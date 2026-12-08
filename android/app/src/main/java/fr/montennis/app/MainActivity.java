package fr.montennis.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

import android.view.View;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebSettings;
import android.webkit.WebView;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Le plugin maison doit être enregistré avant super.onCreate
        registerPlugin(TenupPlugin.class);
        super.onCreate(savedInstanceState);
        keepWidgetAction(getIntent());
        imeResize();
        capTextZoom();
        survivePageEngine();
    }

    /** Dernier redémarrage de l'écran après un arrêt du moteur web (garde-fou contre une boucle). */
    private static long lastRebuild = 0;

    /**
     * 4.108.1 : Android peut arrêter le moteur des pages web (manque de mémoire quand Montée est en arrière-plan,
     * mise à jour de « Android System WebView » la nuit). Capacitor ne le prend pas en charge : Android arrêtait alors
     * toute l'application (rapport de plantage). On le prend en charge : l'écran de Montée est reconstruit
     * (les données sont gardées sur le téléphone) ; deux arrêts en moins de 10 s : on ferme proprement.
     */
    private void survivePageEngine() {
        if (getBridge() == null) return;
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public boolean onRenderProcessGone(WebView webView, RenderProcessGoneDetail detail) {
                if (isFinishing()) return true;
                long now = System.currentTimeMillis();
                boolean loop = now - lastRebuild < 10000;
                lastRebuild = now;
                if (loop) finish(); else recreate();
                return true;
            }
        });
    }

    /** 4.99.3 : la WebView applique la taille de police du téléphone. On la suit jusqu'à 120 %
     *  (« Grande ») ; au-delà (130 %, et jusqu'à 200 % sur Android 14) les chiffres et les rails
     *  débordaient à 360 px de large : on s'arrête à 120 %, vérifié sans débordement. */
    private void capTextZoom() {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        WebSettings ws = getBridge().getWebView().getSettings();
        float fs = getResources().getConfiguration().fontScale;
        ws.setTextZoom(Math.round(Math.max(1f, Math.min(fs, 1.2f)) * 100));
    }

    /** Edge-to-edge : le clavier ne redimensionne plus la WebView. On ajoute nous-mêmes
     *  une marge basse égale à la hauteur du clavier, pour que la page puisse défiler
     *  jusqu'au champ actif (ex. la note de revanche). */
    private void imeResize() {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        final View wv = getBridge().getWebView();
        final View parent = (View) wv.getParent();
        ViewCompat.setOnApplyWindowInsetsListener(parent, (v, insets) -> {
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            Insets nav = insets.getInsets(WindowInsetsCompat.Type.navigationBars());
            int bottom = Math.max(ime.bottom - nav.bottom, 0);
            v.setPadding(0, 0, 0, insets.isVisible(WindowInsetsCompat.Type.ime()) ? bottom : 0);
            return insets;
        });
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        keepWidgetAction(intent);
    }

    /** Un widget a été touché : on garde l'action, l'app web la lit au réveil (Tenup.takeAction). */
    private void keepWidgetAction(Intent intent) {
        if (intent == null) return;
        // Health Connect demande « pourquoi Montée lit tes séances » : on ouvre la page Santé connectée
        if ("android.intent.action.VIEW_PERMISSION_USAGE".equals(intent.getAction())) {
            MonteeStore.put(this, "action", "montee://open/sante");
            return;
        }
        Uri u = intent.getData();
        if (u != null && "montee".equals(u.getScheme())) {
            MonteeStore.put(this, "action", u.toString());
            intent.setData(null);
        }
    }
}
