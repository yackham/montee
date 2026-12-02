package fr.montennis.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DatePickerDialog;
import android.view.Gravity;
import android.widget.LinearLayout;
import android.widget.NumberPicker;
import android.widget.TextView;

import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;

import java.util.Calendar;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * 4.78.0 (Yann, 2/12) : le sélecteur NATIF de date et d'heure.
 * Le calendrier d'Android, puis l'heure en deux roues (heures, minutes par pas de 10 min).
 * « Sans heure » garde le jour quand l'heure n'est pas encore fixée.
 */
final class NatPicker {
    private NatPicker() {}

    static void show(final Activity act, final PluginCall call) {
        if (act == null) { call.resolve(res(false, "", "")); return; }
        act.runOnUiThread(() -> start(act, call));
    }

    private static JSObject res(boolean ok, String d, String t) {
        JSObject o = new JSObject();
        o.put("ok", ok);
        o.put("date", d);
        o.put("time", t);
        return o;
    }

    private static void finish(PluginCall call, AtomicBoolean done, boolean ok, String d, String t) {
        if (done.compareAndSet(false, true)) call.resolve(res(ok, d, t));
    }

    private static void start(final Activity act, final PluginCall call) {
        final String mode = call.getString("mode", "datetime");
        final String date = call.getString("date", "");
        final String time = call.getString("time", "");
        final String title = call.getString("title", "");
        final int step = Math.max(1, Math.min(30, call.getInt("step", 10)));
        final int hMin = call.getInt("hMin", 0);
        final int hMax = Math.max(hMin, call.getInt("hMax", 24 * 60 - step));
        final boolean dark = call.getBoolean("dark", false);
        final int theme = dark ? android.R.style.Theme_DeviceDefault_Dialog_Alert : android.R.style.Theme_DeviceDefault_Light_Dialog_Alert;
        final AtomicBoolean done = new AtomicBoolean(false);
        if ("time".equals(mode)) { askTime(act, call, theme, title, "", time, step, hMin, hMax, false, done); return; }

        Calendar c = Calendar.getInstance();
        int[] ymd = parseDay(date);
        Long minMs = dayMs(call.getString("min", ""));
        Long maxMs = dayMs(call.getString("max", ""));
        if (ymd != null) c.set(ymd[0], ymd[1] - 1, ymd[2]);
        else if (minMs != null && minMs > c.getTimeInMillis()) c.setTimeInMillis(minMs);
        final String t0 = time.isEmpty() && date.isEmpty() ? "18:00" : time;
        DatePickerDialog dp = new DatePickerDialog(act, theme, (v, y, m, d) -> {
            String day = String.format(Locale.US, "%04d-%02d-%02d", y, m + 1, d);
            if ("date".equals(mode)) finish(call, done, true, day, "");
            else askTime(act, call, theme, title, day, t0, step, hMin, hMax, true, done);
        }, c.get(Calendar.YEAR), c.get(Calendar.MONTH), c.get(Calendar.DAY_OF_MONTH));
        if (minMs != null) dp.getDatePicker().setMinDate(minMs);
        if (maxMs != null) dp.getDatePicker().setMaxDate(maxMs);
        dp.getDatePicker().setFirstDayOfWeek(Calendar.MONDAY);
        dp.setOnCancelListener(x -> finish(call, done, false, "", ""));
        dp.show();
    }

    private static void askTime(final Activity act, final PluginCall call, int theme, String title, final String day, String time,
                                final int step, final int hMin, final int hMax, boolean withDay, final AtomicBoolean done) {
        int cur = 18 * 60;
        String[] p = time.split(":");
        if (p.length >= 2) {
            try { cur = Integer.parseInt(p[0].trim()) * 60 + Integer.parseInt(p[1].trim()); } catch (NumberFormatException e) { cur = 18 * 60; }
        }
        cur = Math.round(cur / (float) step) * step;
        cur = Math.min(Math.max(cur, hMin), hMax);

        final NumberPicker hp = new NumberPicker(act);
        final NumberPicker mp = new NumberPicker(act);
        hp.setMinValue(hMin / 60);
        hp.setMaxValue(hMax / 60);
        hp.setValue(cur / 60);
        hp.setFormatter(v -> String.format(Locale.US, "%02d", v));
        hp.setWrapSelectorWheel(false);
        final int n = 60 / step;
        String[] mins = new String[n];
        for (int i = 0; i < n; i++) mins[i] = String.format(Locale.US, "%02d", i * step);
        mp.setMinValue(0);
        mp.setMaxValue(n - 1);
        mp.setDisplayedValues(mins);
        mp.setValue(Math.min(n - 1, (cur % 60) / step));
        hp.setDescendantFocusability(NumberPicker.FOCUS_BLOCK_DESCENDANTS);
        mp.setDescendantFocusability(NumberPicker.FOCUS_BLOCK_DESCENDANTS);

        LinearLayout row = new LinearLayout(act);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER);
        TextView sep = new TextView(act);
        sep.setText(":");
        sep.setTextSize(22);
        int pad = (int) (16 * act.getResources().getDisplayMetrics().density);
        sep.setPadding(pad / 2, 0, pad / 2, 0);
        row.addView(hp);
        row.addView(sep);
        row.addView(mp);
        row.setPadding(pad, pad, pad, 0);

        AlertDialog.Builder b = new AlertDialog.Builder(act, theme)
            .setTitle(title.isEmpty() ? "Heure" : title)
            .setView(row)
            .setPositiveButton("OK", (dlg, w) -> {
                int m = hp.getValue() * 60 + mp.getValue() * step;
                m = Math.min(Math.max(m, hMin), hMax);
                finish(call, done, true, day, String.format(Locale.US, "%02d:%02d", m / 60, m % 60));
            })
            .setNegativeButton("Annuler", (dlg, w) -> finish(call, done, false, "", ""))
            .setOnCancelListener(dlg -> finish(call, done, false, "", ""));
        if (withDay) b.setNeutralButton("Sans heure", (dlg, w) -> finish(call, done, true, day, ""));
        b.show();
    }

    private static int[] parseDay(String s) {
        if (s == null || s.length() < 10) return null;
        try {
            return new int[] { Integer.parseInt(s.substring(0, 4)), Integer.parseInt(s.substring(5, 7)), Integer.parseInt(s.substring(8, 10)) };
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static Long dayMs(String s) {
        int[] p = parseDay(s);
        if (p == null) return null;
        Calendar c = Calendar.getInstance();
        c.clear();
        c.set(p[0], p[1] - 1, p[2], 0, 0, 0);
        return c.getTimeInMillis();
    }
}
