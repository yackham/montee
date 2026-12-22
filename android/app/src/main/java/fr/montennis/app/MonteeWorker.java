package fr.montennis.app;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;

import androidx.annotation.NonNull;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.ExistingWorkPolicy;
import androidx.work.OneTimeWorkRequest;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** En arrière-plan (toutes les 3 h environ, quand Android le permet) : nouveaux matchs et notification. */
public class MonteeWorker extends Worker {
    static final String NAME = "montee-refresh";
    /** 4.5.0 : relance calée sur un moment utile (≈ 2 h 30 après un match prévu, matin de la sortie du classement). */
    static final String TAG_AT = "montee-refresh-at";
    static final String TAG_DUE = "montee-refresh-due";

    public MonteeWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    static void schedule(Context ctx) {
        Constraints c = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        PeriodicWorkRequest req = new PeriodicWorkRequest.Builder(MonteeWorker.class, 3, TimeUnit.HOURS)
                .setConstraints(c)
                .setInitialDelay(1, TimeUnit.HOURS)
                .build();
        WorkManager.getInstance(ctx).enqueueUniquePeriodicWork(NAME, ExistingPeriodicWorkPolicy.KEEP, req);
    }

    /**
     * 4.5.0 : une relance par moment utile (liste « ms,ms,… » envoyée par l'appli), d'ici 14 jours, 8 au plus.
     * Chaque moment a son propre nom : rien n'est remplacé ni annulé pendant qu'il tourne.
     * Appelé seulement depuis l'appli (setState), jamais depuis une relance en cours.
     */
    static void scheduleMoments(Context ctx) {
        WorkManager wm = WorkManager.getInstance(ctx);
        wm.cancelAllWorkByTag(TAG_AT); // les moments d'avant (match déplacé ou supprimé)
        String m = MonteeStore.get(ctx, "moments");
        if (m == null || m.isEmpty()) return;
        long now = System.currentTimeMillis();
        Constraints c = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        int n = 0;
        for (String x : m.split(",")) {
            long t;
            try { t = Long.parseLong(x.trim()); } catch (NumberFormatException e) { continue; }
            if (t <= now + 5 * 60000L || t - now > 14L * 86400000L) continue;
            OneTimeWorkRequest req = new OneTimeWorkRequest.Builder(MonteeWorker.class)
                    .setConstraints(c)
                    .addTag(TAG_AT)
                    .setInitialDelay(t - now, TimeUnit.MILLISECONDS)
                    .build();
            wm.enqueueUniqueWork(TAG_AT + "-" + t, ExistingWorkPolicy.KEEP, req);
            if (++n >= 8) break;
        }
    }

    /** 4.205.0 : une relance à l'heure de la prochaine lecture utile. Un nom par heure : rien n'est annulé pendant qu'il tourne ; en trop, elle ne lit rien (due). */
    static void scheduleDue(Context ctx, long t) {
        long wait = t - System.currentTimeMillis();
        if (wait < 5 * 60000L || wait > 3 * 86400000L) return;
        Constraints c = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        WorkManager.getInstance(ctx).enqueueUniqueWork(TAG_DUE + "-" + t, ExistingWorkPolicy.KEEP, new OneTimeWorkRequest.Builder(MonteeWorker.class)
                .setConstraints(c).addTag(TAG_DUE).setInitialDelay(wait, TimeUnit.MILLISECONDS).build());
    }

    /** Appelé seulement depuis l'appli (setState), jamais depuis une relance en cours. */
    static void rescheduleDue(Context ctx, long t) {
        WorkManager.getInstance(ctx).cancelAllWorkByTag(TAG_DUE);
        scheduleDue(ctx, t);
    }

    /** 4.205.0 : entre 21 h et 8 h, Android n'affiche rien : la lecture attend 8 h 05 (avant : lue la nuit, puis relue le matin pour prévenir). */
    static long morning(long now) {
        java.util.Calendar d = java.util.Calendar.getInstance();
        d.setTimeInMillis(now);
        int h = d.get(java.util.Calendar.HOUR_OF_DAY);
        if (h >= 8 && h < 21) return 0;
        if (h >= 21) d.add(java.util.Calendar.DAY_OF_YEAR, 1);
        d.set(java.util.Calendar.HOUR_OF_DAY, 8);
        d.set(java.util.Calendar.MINUTE, 5);
        return d.getTimeInMillis();
    }

    private static final java.util.regex.Pattern NEXT = java.util.regex.Pattern.compile("next\"?:([0-9]{12,14})");

    static void cancel(Context ctx) {
        WorkManager.getInstance(ctx).cancelAllWorkByTag(TAG_DUE);
        WorkManager.getInstance(ctx).cancelUniqueWork(NAME);
        WorkManager.getInstance(ctx).cancelAllWorkByTag(TAG_AT);
    }

    /** Lecture silencieuse de Ten'Up ; à appeler hors du fil principal. */
    static String fetch(final Context ctx, final String script, long timeoutSec) {
        return fetch(ctx, null, script, timeoutSec);
    }

    /**
     * 4.205.0 (Yann, 22/12 : peser moins sur Ten'Up) : app ouverte, la page Ten'Up cachée sert à toutes les lectures d'une même synchro
     * (avant : la page d'accueil de Ten'Up rechargée en entier à chaque lecture). Jetée 45 s après la dernière, ou à la moindre erreur.
     * Lue et écrite seulement sur le fil principal.
     */
    private static TenupWeb warm;
    private static android.app.Activity warmFor;
    private static final Handler WARM = new Handler(Looper.getMainLooper());

    /** À appeler sur le fil principal. */
    private static void dropNow() {
        WARM.removeCallbacksAndMessages(null);
        TenupWeb w = warm;
        warm = null;
        warmFor = null;
        if (w != null) w.destroy();
    }

    /** La session ou le cache Ten'Up vont changer (connexion, page ouverte, réparation, déconnexion) : la prochaine lecture repart d'une page neuve. */
    static void dropWarm() { new Handler(Looper.getMainLooper()).post(MonteeWorker::dropNow); }

    static String fetch(final Context ctx, final android.app.Activity activity, final String script, long timeoutSec) {
        final String[] out = {null};
        final CountDownLatch latch = new CountDownLatch(1);
        final Handler main = new Handler(Looper.getMainLooper());
        final TenupWeb[] holder = {null};
        main.post(() -> {
            // 4.108.1 : moteur web indisponible (« Android System WebView » en cours de mise à jour, la nuit) : la création
            // de la WebView lève une exception ; sur le fil principal, elle arrêtait l'application. On finit en erreur.
            try {
                if (activity != null && warm != null) {
                    if (warmFor == activity && warm.reusable()) {
                        TenupWeb w = warm;
                        warm = null; // en cours d'usage : une autre lecture en même temps prendrait sa propre page
                        warmFor = null;
                        WARM.removeCallbacksAndMessages(null);
                        holder[0] = w;
                        w.again(script, text -> { out[0] = text; latch.countDown(); return true; });
                        return;
                    }
                    dropNow();
                }
                TenupWeb tw = new TenupWeb(activity != null ? activity : ctx, script);
                holder[0] = tw;
                tw.listener = text -> { out[0] = text; latch.countDown(); return true; };
                tw.attachHidden(activity);
                tw.load();
            } catch (Throwable e) {
                out[0] = "MONTEE-ERR moteur web indisponible, réessaie";
                latch.countDown();
            }
        });
        try { latch.await(timeoutSec, TimeUnit.SECONDS); } catch (InterruptedException ignored) {}
        final boolean keep = activity != null && out[0] != null && out[0].startsWith("MONTEE1");
        main.post(() -> {
            TenupWeb w = holder[0];
            if (w == null) return;
            if (!keep || activity.isFinishing() || !w.reusable()) { w.destroy(); return; }
            dropNow();
            warm = w;
            warmFor = activity;
            WARM.postDelayed(MonteeWorker::dropNow, 45000);
        });
        return out[0] == null ? "MONTEE-ERR délai dépassé" : out[0];
    }

    @NonNull
    @Override
    public Result doWork() {
        // 4.108.1 : une relance de nuit ne doit jamais arrêter l'application, quoi qu'il arrive
        try { return work(); } catch (Throwable e) {
            try { MonteeStore.log(getApplicationContext(), "erreur"); } catch (Throwable ignored) {}
            return Result.success();
        }
    }

    private Result work() {
        Context ctx = getApplicationContext();
        String script = MonteeStore.get(ctx, "script");
        String state = MonteeStore.get(ctx, "state");
        if (script == null || state == null) return Result.success();
        // 4.205.0 : rien d'attendu avant cette heure (fin de match, sortie, poule, suivis) ou pause après un refus : la page Ten'Up n'est même pas chargée
        long now = System.currentTimeMillis(), due = 0;
        try { due = Long.parseLong(String.valueOf(MonteeStore.get(ctx, "due"))); } catch (NumberFormatException ignored) {}
        if (due > now + 120000L) { scheduleDue(ctx, due); return Result.success(); }
        long am = morning(now);
        if (am > 0) { scheduleDue(ctx, am); return Result.success(); }
        String text = fetch(ctx, script, 40);
        boolean refus = text.startsWith("MONTEE-ERR refus") || text.substring(0, Math.min(80, text.length())).contains("\"stop\":\"refus\"");
        java.util.regex.Matcher nx = NEXT.matcher(text.startsWith("MONTEE1") ? text.substring(0, Math.min(80, text.length())) : text);
        if (nx.find()) {
            MonteeStore.put(ctx, "due", nx.group(1));
            if (refus) MonteeStore.put(ctx, "stop", nx.group(1));
            scheduleDue(ctx, Long.parseLong(nx.group(1)));
        }
        if (text.startsWith("MONTEE1")) {
            // une relance « joueurs suivis » n'écrase pas un palmarès pas encore importé (comme sur iPhone)
            if (!text.contains("\"folOnly\":true") || MonteeStore.get(ctx, "pending") == null) MonteeStore.put(ctx, "pending", text);
            String[] note = MonteeSummary.compute(ctx, text, MonteeStore.get(ctx, "state"));
            int sent = 0;
            if (note != null) for (int i = 0; i + 2 < note.length; i += 3) { MonteeNotify.show(ctx, MonteeNotify.CHANNEL, note[i], note[i + 1], note[i + 2].isEmpty() ? "montee://open/accueil" : note[i + 2]); sent++; } // 4.90.2 : chaque notif ouvre son écran
            MonteeStore.log(ctx, sent > 0 ? "notif:" + sent : "rien");
        } else if (text.contains("connecte-toi")) {
            MonteeStore.log(ctx, "deconnecte");
            if (!MonteeStore.flag(ctx, "expiredNotified")) {
                MonteeStore.flag(ctx, "expiredNotified", true);
                MonteeNotify.show(ctx, MonteeNotify.CHANNEL, "Ten'Up t'a déconnecté", "Ouvre Montée et reconnecte-toi pour suivre tes nouveaux matchs.", "montee://open/tenup");
            }
        } else if (refus || text.startsWith("MONTEE-ERR lent")) {
            MonteeStore.log(ctx, refus ? "refus" : "lent");
        } else if (!text.startsWith("MONTEE-ERR rien à lire")) {
            MonteeStore.log(ctx, text.contains("délai") ? "timeout" : text.contains("maintenance") ? "maintenance" : text.contains("moteur web") ? "moteur" : "erreur");
        }
        return Result.success();
    }
}
