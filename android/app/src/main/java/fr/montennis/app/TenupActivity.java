package fr.montennis.app;

import android.graphics.Color;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.ViewGroup;
import android.view.View;
import android.widget.Button;
import android.widget.ProgressBar;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

/**
 * Écran de connexion : la vraie page Ten'Up. 4.163.0 (Yann, 15/12) : une petite vérification « session ouverte ? »
 * toutes les 2 s et à chaque page ; dès que c'est bon, « C'est bon, tu es connecté », l'écran se ferme et Montée lit
 * ta saison dans l'app (étapes visibles). Avant : toute la lecture se faisait ici, toutes les 12 s, texte figé.
 */
public class TenupActivity extends AppCompatActivity {
    interface Callback {
        void done(String text);
    }

    /** Renseignés par le plugin juste avant d'ouvrir l'écran. */
    static String script;
    static Callback callback;
    /** Thème sombre de l'app (Nuit…) : l'écran prend ses couleurs. */
    static boolean dark;

    private TenupWeb tw;
    private TextView status, note, dot;
    private ProgressBar bar;
    private final Handler main = new Handler(Looper.getMainLooper());
    private Runnable tick;
    private boolean closed = false;
    private boolean blocked = false;
    private boolean connected = false;

    private int dp(int v) {
        return (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics());
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (script == null) { finish(); return; }
        final boolean dk = dark;
        int bg = dk ? Color.rgb(23, 24, 28) : Color.rgb(246, 242, 236);
        int ink = dk ? Color.rgb(242, 243, 245) : Color.rgb(18, 18, 18);
        int muted = dk ? Color.rgb(157, 161, 171) : Color.rgb(98, 91, 85);
        int ok = dk ? Color.rgb(111, 194, 143) : Color.rgb(31, 92, 63);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(bg);

        LinearLayout head = new LinearLayout(this);
        head.setOrientation(LinearLayout.VERTICAL);
        head.setPadding(dp(20), dp(12), dp(8), dp(12));

        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        TextView title = new TextView(this);
        title.setText("Connecte-toi à Ten'Up");
        title.setTextColor(ink);
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
        title.setTypeface(title.getTypeface(), android.graphics.Typeface.BOLD);
        row.addView(title, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        Button cancel = new Button(this);
        cancel.setText("Annuler");
        cancel.setAllCaps(false);
        cancel.setTextColor(dk ? muted : ok);
        cancel.setBackgroundColor(Color.TRANSPARENT);
        cancel.setOnClickListener(v -> close(null));
        row.addView(cancel);
        head.addView(row);

        LinearLayout st = new LinearLayout(this);
        st.setOrientation(LinearLayout.HORIZONTAL);
        st.setGravity(Gravity.CENTER_VERTICAL);
        st.setPadding(0, 0, dp(12), 0);
        dot = new TextView(this);
        dot.setText("●");
        dot.setTextColor(dk ? Color.rgb(212, 230, 74) : ok);
        dot.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        dot.setPadding(dp(2), 0, dp(8), 0);
        status = new TextView(this);
        status.setText("J'attends ta connexion…");
        status.setTextColor(ink);
        status.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        status.setTypeface(status.getTypeface(), android.graphics.Typeface.BOLD);
        st.addView(dot);
        st.addView(status);
        head.addView(st);

        note = new TextView(this);
        note.setText("Dès que tu es connecté, je reviens tout seul dans Montée. Ton mot de passe reste sur cette page.");
        note.setTextColor(muted);
        note.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f);
        note.setPadding(0, dp(4), dp(12), 0);
        head.addView(note);

        bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        bar.setMax(100);
        bar.setProgress(0);
        bar.setProgressTintList(android.content.res.ColorStateList.valueOf(ok));
        bar.setProgressBackgroundTintList(android.content.res.ColorStateList.valueOf(dk ? Color.argb(40, 255, 255, 255) : Color.argb(26, 0, 0, 0)));
        bar.setVisibility(View.GONE);
        LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(4));
        bp.setMargins(0, dp(10), dp(12), 0);
        head.addView(bar, bp);

        tw = new TenupWeb(this, script);
        tw.runGuardMs = 9000; // 4.163.0 : une vérification coupée par un changement de page ne bloque plus 20 s
        root.addView(head, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        root.addView(tw.web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        setContentView(root);
        try { new WindowInsetsControllerCompat(getWindow(), root).setAppearanceLightStatusBars(!dk); } catch (Exception ignored) {}

        // Bord à bord (Android 15) : on laisse la place aux barres système
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets b = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.ime());
            v.setPadding(b.left, b.top, b.right, b.bottom);
            return WindowInsetsCompat.CONSUMED;
        });

        tw.onGone = () -> close(null); // 4.108.1 : moteur web arrêté par Android : la connexion se ferme, l'app continue
        tw.listener = text -> {
            if (text.startsWith("MONTEE-OK")) { didConnect(); return true; }
            return false;
        };
        int wv = webViewMajor();
        if (wv > 0 && wv < 100) note.setText("Le moteur web de ce téléphone est trop ancien (version " + wv + ") : mets à jour « Android System WebView » et Chrome dans le Play Store.");
        tw.onPage = () -> tw.web.evaluateJavascript(
                "((document.body&&/temporarily restricted|unusual activity|acc[eè]s.*restreint/i.test(document.body.innerText))||document.querySelector('iframe[src*=\\'captcha-delivery\\']'))?'1':'0'",
                v -> {
                    if (connected) return;
                    if (v != null && v.contains("1")) {
                        blocked = true;
                        note.setText("Ten'Up bloque temporairement ce réseau ou cet appareil. Réessaie plus tard, en wifi ou en 4G.");
                    } else if (blocked) {
                        blocked = false;
                        note.setText("Dès que tu es connecté, je reviens tout seul dans Montée. Ton mot de passe reste sur cette page.");
                    }
                });
        tw.load();
        // La connexion peut aboutir sans rechargement de page : on revérifie toutes les 2 s (requête légère).
        tick = new Runnable() {
            @Override
            public void run() {
                if (closed || connected) return;
                if (!blocked) tw.runScript();
                main.postDelayed(this, 2000);
            }
        };
        main.postDelayed(tick, 2000);

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (tw.web.canGoBack()) tw.web.goBack();
                else close(null);
            }
        });
    }

    /** Session ouverte : on le dit, puis on revient dans Montée (la lecture se fait dans l'app). */
    private void didConnect() {
        if (connected || closed) return;
        connected = true;
        main.removeCallbacks(tick);
        dot.setText("✓");
        dot.setTextColor(dark ? Color.rgb(111, 194, 143) : Color.rgb(31, 92, 63));
        dot.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        status.setText("C'est bon, tu es connecté");
        note.setText("Je reviens dans Montée…");
        bar.setVisibility(View.VISIBLE);
        android.animation.ObjectAnimator.ofInt(bar, "progress", 0, 100).setDuration(600).start();
        tw.web.setAlpha(0.5f);
        tw.web.setEnabled(false);
        main.postDelayed(() -> close("MONTEE-OK"), 700);
    }

    /** Version principale du moteur web Android (ex. 103), 0 si inconnue. */
    private static int webViewMajor() {
        try {
            if (android.os.Build.VERSION.SDK_INT < 26) return 0;
            android.content.pm.PackageInfo p = android.webkit.WebView.getCurrentWebViewPackage();
            if (p == null || p.versionName == null) return 0;
            return Integer.parseInt(p.versionName.split("\\.")[0]);
        } catch (Exception e) {
            return 0;
        }
    }

    private void close(String text) {
        if (closed) return;
        closed = true;
        main.removeCallbacksAndMessages(null);
        Callback c = callback;
        callback = null;
        script = null;
        if (c != null) c.done(text);
        finish();
    }

    @Override
    protected void onDestroy() {
        if (!closed) {
            closed = true;
            main.removeCallbacksAndMessages(null);
            Callback c = callback;
            callback = null;
            if (c != null) c.done(null);
        }
        if (tw != null) tw.destroy();
        super.onDestroy();
    }
}
