package com.timecool.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.PendingIntent;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Environment;
import android.provider.ContactsContract;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.provider.MediaStore;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import androidx.credentials.CreateCredentialResponse;
import androidx.credentials.CreatePasswordRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.CreateCredentialException;
import androidx.credentials.exceptions.GetCredentialException;

import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

import java.util.concurrent.Executors;
import android.view.Window;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

public class MainActivity extends Activity {

    private WebView webView;

    /** Mission 79 : retour arriere au niveau d API 36 (RetourPredictif), sinon null. */
    private Object retourPredictif;

    /** Callback du sélecteur de fichiers, le temps que l'utilisateur choisisse. */
    private ValueCallback<Uri[]> fileCallback;

    private static final int REQ_FICHIER = 1001;
    private static final int REQ_CONTACTS = 1002;
    private static final int REQ_LOCALISATION = 1003;
    private static final int REQ_EXPORT_FICHIER = 1004;
    private static final int REQ_CAMERA = 1005;
    private static final int REQ_NOTIFICATIONS = 1006;
    private static final int REQ_MICRO = 1007;

    /* Identifiants des rappels programmes. Necessaires pour les annuler :
       AlarmManager n offre aucun moyen de lister ses propres alarmes. */
    private final java.util.HashSet<Integer> idsRappels = new java.util.HashSet<>();

    /** Demande de camera venue de la WebView, en attente de la reponse Android. */
    private PermissionRequest requeteCameraEnAttente;

    /** Demande de micro venue de la WebView, meme mecanique que la camera. */
    private PermissionRequest requeteMicroEnAttente;

    /** Reconnaissance vocale d'Android. Vit sur le thread principal. */
    private SpeechRecognizer dictee;
    private boolean dicteeEnCours;

    /** Prompt de géolocalisation en attente d'une réponse à la permission runtime. */
    private String origineLocalisationEnAttente;
    private GeolocationPermissions.Callback callbackLocalisationEnAttente;

    /** Export de fichier en attente d'une réponse à la permission runtime (Android ≤ 9). */
    private String exportEnAttenteNom;
    private String exportEnAttenteContenu;
    private String exportEnAttenteMime;

    /** Alias de la clé Keystore protégeant le jeton de session pour la connexion biométrique. */
    private static final String ALIAS_CLE_BIOMETRIE = "timecool_biometrie_jeton";
    private static final String PREFS_BIOMETRIE = "timecool_biometrie";

    /*
     * Resultat Google en attente de livraison a la page.
     *
     * Statiques a dessein : pendant que le selecteur de comptes Google
     * occupe l'ecran, le systeme peut detruire puis recreer cette
     * activite. La WebView est alors reconstruite et rechargee depuis
     * zero — l'utilisateur revient a l'ecran d'accueil, et le callback
     * ecrirait dans une WebView qui n'existe plus : jeton perdu, aucun
     * message, aucun appel au serveur.
     *
     * En conservant le resultat hors de l'instance, il est livre des que
     * la page est prete, que ce soit la meme activite ou la suivante.
     */
    private static String jetonGoogleEnAttente = null;
    private static String erreurGoogleEnAttente = null;

    /**
     * Activite actuellement vivante.
     *
     * Indispensable : rendre seulement le jeton statique ne suffisait
     * pas. L'ancienne activite, detruite, conservait pagePrete a true et
     * sa vieille WebView ; elle consommait donc le jeton et l'ecrivait
     * dans le vide, et la nouvelle n'avait plus rien a livrer.
     * La livraison passe desormais par l'instance courante, jamais par
     * celle qui a recu le callback.
     */
    private static MainActivity instanceCourante = null;

    /** La page est-elle chargee et capable de recevoir un appel JS ? */
    private boolean pagePrete = false;

    /*
     * Identifiant client Google servant d'audience au jeton d'identite.
     * Credential Manager attend celui de type « Application Web », pas
     * celui de type « Android ». Doit rester identique a
     * google_client_ids dans config.php, qui verifie l'audience.
     */
    private static final String GOOGLE_CLIENT_ID =
        "696652298607-q4b7qk6qno95apbfp1fb8r3hnn48rv2o.apps.googleusercontent.com";

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Plein écran sans barre de titre
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().setFlags(
            WindowManager.LayoutParams.FLAG_FULLSCREEN,
            WindowManager.LayoutParams.FLAG_FULLSCREEN
        );

        // Cette instance devient celle qui recevra les livraisons.
        instanceCourante = this;

        setContentView(R.layout.activity_main);

        webView = findViewById(R.id.webview);

        // Mission 79 : niveau 35 et plus, l affichage passe sous les barres systeme.
        installerBordABord();

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        // Sans ceci, onGeolocationPermissionsShowPrompt n'est jamais
        // déclenché : la WebView refuse silencieusement toute demande
        // navigator.geolocation, permission Android accordée ou non.
        settings.setGeolocationEnabled(true);

        // Les copies déchiffrées laissées par « Ouvrir » (cache/documents/) ne
        // survivent pas à un redémarrage de l'application.
        viderDocumentsOuvertsReellement();

        // Pont natif : donne à la page l'accès au carnet d'adresses.
        webView.addJavascriptInterface(new PontNatif(), "TimeCoolNatif");

        // Conserve la navigation interne dans la WebView
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url.startsWith("file://")) {
                    return false;
                }
                /*
                 * Une adresse qui n'est pas une page web ne concerne pas
                 * la WebView : elle designe une autre application du
                 * telephone. Rendre true sans rien faire, comme avant,
                 * revenait a dire « je m'en occupe » puis a l'avaler en
                 * silence — le bouton « Inviter sur TimeCool » ne
                 * produisait donc rien, pas meme un message.
                 */
                /*
                 * L'application affiche sa propre page en file:// : toute
                 * adresse en http(s) sort donc forcement d'elle, et doit
                 * partir vers l'application du telephone qui sait la
                 * traiter — WhatsApp, le navigateur, la messagerie.
                 *
                 * Les appels a l'API ne passent pas par ici : fetch()
                 * n'est pas une navigation.
                 */
                if (url.startsWith("sms:") || url.startsWith("smsto:")
                        || url.startsWith("tel:") || url.startsWith("mailto:")
                        || url.startsWith("geo:")
                        || url.startsWith("http://") || url.startsWith("https://")) {
                    try {
                        Intent sortie = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                        sortie.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(sortie);
                    } catch (Exception e) {
                        // Aucune application pour ce type d'adresse : on
                        // le dit, plutot que de laisser croire a un envoi.
                        appelerJs("tcOuvertureImpossible", url);
                    }
                    return true;
                }
                return true;
            }

            @Override
            public void doUpdateVisitedHistory(WebView vue, String url, boolean recharge) {
                super.doUpdateVisitedHistory(vue, url, recharge);
                majRetourPredictif();
            }

            @Override
            public void onPageFinished(WebView vue, String url) {
                // La page est prete : on livre un eventuel resultat Google
                // arrive pendant qu'elle ne l'etait pas — cas typique d'une
                // activite recreee pendant le selecteur de comptes.
                pagePrete = true;
                livrerResultatGoogle();
            }
        });

        // Mission 79 : au niveau 36 (Google Play), Android 16 n appelle plus
        // onBackPressed ; le retour passe par RetourPredictif.
        if (Build.VERSION.SDK_INT >= 33 && getApplicationInfo().targetSdkVersion >= 36) {
            retourPredictif = new RetourPredictif(this, webView);
        }

        /*
         * Sans onShowFileChooser, l'implémentation par défaut renvoie false
         * et AUCUN sélecteur de fichier ne s'ouvre : tout <input type="file">
         * de la page reste inerte dans l'APK, sans erreur ni message.
         * C'est ce qui rendait « Importer mes clés » sans effet.
         */
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView vue,
                                             ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                // Un sélecteur déjà ouvert doit être clos, sinon son callback
                // resterait en attente indéfiniment.
                if (fileCallback != null) {
                    fileCallback.onReceiveValue(null);
                }
                fileCallback = callback;

                try {
                    Intent intent = params.createIntent();
                    startActivityForResult(intent, REQ_FICHIER);
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }

            /*
             * Sans cet override, la WebView refuse toute demande de camera
             * de la page : getUserMedia echoue silencieusement et le
             * scanner de QR reste noir, sans erreur exploitable.
             *
             * Deux autorisations distinctes sont necessaires : celle
             * d'Android (permission systeme) et celle de la WebView. On
             * n'accorde la seconde qu'une fois la premiere obtenue.
             */
            @Override
            public void onPermissionRequest(final PermissionRequest requete) {
                boolean veutCamera = false;
                boolean veutMicro = false;
                for (String r : requete.getResources()) {
                    if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)) {
                        veutCamera = true;
                    } else if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) {
                        veutMicro = true;
                    }
                }
                /*
                 * Le micro suit la meme mecanique que la camera. Avant, il
                 * tombait dans le refus d'office ci-dessous : la page
                 * recevait « refuse » sans qu'aucune fenetre n'apparaisse,
                 * et rien ne permettait de revenir dessus.
                 */
                if (veutMicro && !veutCamera) {
                    if (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)
                            == PackageManager.PERMISSION_GRANTED) {
                        requete.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
                        return;
                    }
                    if (requeteMicroEnAttente != null) {
                        requeteMicroEnAttente.deny();
                    }
                    requeteMicroEnAttente = requete;
                    requestPermissions(
                        new String[] { android.Manifest.permission.RECORD_AUDIO },
                        REQ_MICRO
                    );
                    return;
                }
                if (!veutCamera) {
                    requete.deny();
                    return;
                }
                if (checkSelfPermission(android.Manifest.permission.CAMERA)
                        == PackageManager.PERMISSION_GRANTED) {
                    requete.grant(new String[] { PermissionRequest.RESOURCE_VIDEO_CAPTURE });
                    return;
                }
                // Une demande deja en attente doit etre refusee avant d'en
                // ouvrir une autre, sinon son callback resterait sans reponse.
                if (requeteCameraEnAttente != null) {
                    requeteCameraEnAttente.deny();
                }
                requeteCameraEnAttente = requete;
                requestPermissions(
                    new String[] { android.Manifest.permission.CAMERA },
                    REQ_CAMERA
                );
            }

            /*
             * Sans cet override, la WebView répond toujours "refusé" à
             * navigator.geolocation, même quand la permission Android est
             * déjà accordée : le prompt WebView est un préalable distinct
             * de la permission système, et les deux doivent être gérés.
             */
            @Override
            public void onGeolocationPermissionsShowPrompt(String origine,
                                                            GeolocationPermissions.Callback callback) {
                // Mission 207 : la position approximative seulement (le manifeste
                // ne declare plus ACCESS_FINE_LOCATION).
                if (checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION)
                        == PackageManager.PERMISSION_GRANTED) {
                    callback.invoke(origine, true, false);
                    return;
                }
                // Un prompt déjà en attente doit être clos avant d'en ouvrir
                // un autre, sinon son callback resterait sans réponse.
                if (callbackLocalisationEnAttente != null) {
                    callbackLocalisationEnAttente.invoke(
                        origineLocalisationEnAttente, false, false);
                }
                origineLocalisationEnAttente = origine;
                callbackLocalisationEnAttente = callback;
                requestPermissions(
                    new String[] {
                        android.Manifest.permission.ACCESS_COARSE_LOCATION
                    },
                    REQ_LOCALISATION
                );
            }
        });

        creerCanauxNotification();

        // Charge l'application depuis les assets
        webView.loadUrl("file:///android_asset/index.html");
    }

    /**
     * Deux canaux plutot qu un seul : le son d un canal ne peut plus etre
     * modifie apres sa creation. Le reglage « Sonneries » choisit donc le
     * canal a utiliser, au lieu d essayer de changer celui en place.
     */
    private void creerCanauxNotification() {
        android.app.NotificationManager gestionnaire =
            (android.app.NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (gestionnaire == null) {
            return;
        }
        android.app.NotificationChannel sonore = new android.app.NotificationChannel(
            RappelReceiver.CANAL_SONORE,
            "Rappels de rendez-vous",
            android.app.NotificationManager.IMPORTANCE_HIGH
        );
        sonore.setDescription("Alerte avant chaque rendez-vous de votre agenda");
        gestionnaire.createNotificationChannel(sonore);

        android.app.NotificationChannel silencieux = new android.app.NotificationChannel(
            RappelReceiver.CANAL_SILENCIEUX,
            "Rappels de rendez-vous (silencieux)",
            android.app.NotificationManager.IMPORTANCE_DEFAULT
        );
        silencieux.setDescription("Rappels sans son ni vibration");
        silencieux.setSound(null, null);
        silencieux.enableVibration(false);
        gestionnaire.createNotificationChannel(silencieux);
    }

    @Override
    protected void onActivityResult(int requete, int resultat, Intent donnees) {
        if (requete == REQ_FICHIER) {
            if (fileCallback == null) {
                return;
            }
            Uri[] fichiers = null;
            if (resultat == Activity.RESULT_OK && donnees != null) {
                if (donnees.getClipData() != null) {
                    int n = donnees.getClipData().getItemCount();
                    fichiers = new Uri[n];
                    for (int i = 0; i < n; i++) {
                        fichiers[i] = donnees.getClipData().getItemAt(i).getUri();
                    }
                } else if (donnees.getData() != null) {
                    fichiers = new Uri[] { donnees.getData() };
                }
            }
            // Toujours répondre, y compris sur annulation : sans cela le
            // champ resterait bloqué et ne pourrait plus être réouvert.
            fileCallback.onReceiveValue(fichiers);
            fileCallback = null;
            return;
        }
        super.onActivityResult(requete, resultat, donnees);
    }

    @Override
    public void onRequestPermissionsResult(int requete, String[] permissions, int[] resultats) {
        if (requete == REQ_NOTIFICATIONS) {
            boolean accorde = resultats.length > 0
                && resultats[0] == PackageManager.PERMISSION_GRANTED;
            appelerJs("tcNotificationsReponse", accorde ? "true" : "false");
            return;
        }
        if (requete == REQ_CAMERA) {
            boolean accorde = resultats.length > 0
                && resultats[0] == PackageManager.PERMISSION_GRANTED;
            if (requeteCameraEnAttente != null) {
                if (accorde) {
                    requeteCameraEnAttente.grant(
                        new String[] { PermissionRequest.RESOURCE_VIDEO_CAPTURE });
                } else {
                    // Toujours repondre, y compris sur refus : sans cela la
                    // page attendrait indefiniment un flux qui ne viendra pas.
                    requeteCameraEnAttente.deny();
                }
                requeteCameraEnAttente = null;
            }
            if (!accorde) {
                appelerJs("tcCameraRefusee", "");
            }
            return;
        }
        if (requete == REQ_MICRO) {
            boolean accorde = resultats.length > 0
                && resultats[0] == PackageManager.PERMISSION_GRANTED;
            if (requeteMicroEnAttente != null) {
                if (accorde) {
                    requeteMicroEnAttente.grant(
                        new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
                } else {
                    // Toujours repondre, refus compris : sans cela la page
                    // attendrait indefiniment un micro qui ne viendra pas.
                    requeteMicroEnAttente.deny();
                }
                requeteMicroEnAttente = null;
            }
            if (!accorde) {
                appelerJs("tcMicroRefuse", "");
            }
            return;
        }
        if (requete == REQ_CONTACTS) {
            boolean accorde = resultats.length > 0
                && resultats[0] == PackageManager.PERMISSION_GRANTED;
            if (accorde) {
                envoyerContactsALaPage();
            } else {
                appelerJs("tcContactsRefuses", "");
            }
            return;
        }
        if (requete == REQ_LOCALISATION) {
            boolean accorde = false;
            for (int r : resultats) {
                if (r == PackageManager.PERMISSION_GRANTED) {
                    accorde = true;
                    break;
                }
            }
            if (callbackLocalisationEnAttente != null) {
                callbackLocalisationEnAttente.invoke(
                    origineLocalisationEnAttente, accorde, false);
                callbackLocalisationEnAttente = null;
                origineLocalisationEnAttente = null;
            }
            return;
        }
        if (requete == REQ_EXPORT_FICHIER) {
            boolean accorde = resultats.length > 0
                && resultats[0] == PackageManager.PERMISSION_GRANTED;
            boolean ok = accorde
                && ecrireFichierReellement(exportEnAttenteNom, exportEnAttenteContenu, exportEnAttenteMime);
            appelerJs("tcExportFichierResultat", ok ? "true" : "false");
            exportEnAttenteNom = null;
            exportEnAttenteContenu = null;
            exportEnAttenteMime = null;
            return;
        }
        super.onRequestPermissionsResult(requete, permissions, resultats);
    }

    /**
     * Livre à la page le résultat Google en attente, s'il y en a un et
     * si la page est prête. Sans effet dans le cas contraire : le
     * résultat reste en attente jusqu'au prochain onPageFinished.
     */
    private static void livrerResultatGoogle() {
        final MainActivity active = instanceCourante;
        // Aucune activite vivante : le resultat reste en attente et sera
        // livre par le onPageFinished de la prochaine.
        if (active == null) {
            return;
        }
        active.runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (!active.pagePrete || active.webView == null) {
                    return;
                }
                if (jetonGoogleEnAttente != null) {
                    String jeton = jetonGoogleEnAttente;
                    jetonGoogleEnAttente = null;
                    active.appelerJs("tcGoogleJeton", jeton);
                } else if (erreurGoogleEnAttente != null) {
                    String err = erreurGoogleEnAttente;
                    erreurGoogleEnAttente = null;
                    active.appelerJs("tcGoogleErreur", err);
                }
            }
        });
    }

    /**
     * Demarre la dictee et renvoie le texte a la page.
     *
     * A appeler sur le thread principal : SpeechRecognizer l'exige, y
     * compris pour sa creation.
     */
    private void demarrerDicteeInterne(String langue) {
        if (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)
                != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(
                new String[] { android.Manifest.permission.RECORD_AUDIO }, REQ_MICRO);
            appelerJs("tcDicteeErreur", "permission");
            return;
        }
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            appelerJs("tcDicteeErreur", "indisponible");
            return;
        }
        arreterDicteeInterne();

        dictee = SpeechRecognizer.createSpeechRecognizer(this);
        dicteeEnCours = true;
        dictee.setRecognitionListener(new RecognitionListener() {
            @Override
            public void onResults(Bundle resultats) {
                java.util.ArrayList<String> mots =
                    resultats.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                String texte = (mots != null && !mots.isEmpty()) ? mots.get(0) : "";
                dicteeEnCours = false;
                appelerJs("tcDicteeFinale", texte);
            }

            @Override
            public void onPartialResults(Bundle resultats) {
                java.util.ArrayList<String> mots =
                    resultats.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (mots != null && !mots.isEmpty()) {
                    appelerJs("tcDicteePartielle", mots.get(0));
                }
            }

            @Override
            public void onError(int code) {
                /*
                 * Toute fin remonte a la page, erreur comprise. Sans
                 * cela on reproduirait le defaut qu'on corrige : un
                 * bouton qui clignote sans que rien ne vienne.
                 */
                dicteeEnCours = false;
                appelerJs("tcDicteeErreur", nomErreurDictee(code));
            }

            @Override public void onReadyForSpeech(Bundle params) { }
            @Override public void onBeginningOfSpeech() { }
            @Override public void onRmsChanged(float niveau) { }
            @Override public void onBufferReceived(byte[] tampon) { }
            @Override public void onEndOfSpeech() { }
            @Override public void onEvent(int type, Bundle params) { }
        });

        Intent intention = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intention.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,
            RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intention.putExtra(RecognizerIntent.EXTRA_LANGUAGE,
            (langue == null || langue.isEmpty()) ? "fr-FR" : langue);
        intention.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        // Le texte s'affiche au fur et a mesure : sans cela on attend la
        // fin sans savoir si quelque chose est entendu.
        try {
            dictee.startListening(intention);
        } catch (Exception e) {
            dicteeEnCours = false;
            appelerJs("tcDicteeErreur", "demarrage");
        }
    }

    /** Libere le micro. Sans appel, il reste tenu par l'application. */
    private void arreterDicteeInterne() {
        dicteeEnCours = false;
        if (dictee != null) {
            try {
                dictee.stopListening();
                dictee.cancel();
                dictee.destroy();
            } catch (Exception e) {
                // Deja detruit : rien a faire.
            }
            dictee = null;
        }
    }

    /** Le code d'erreur d'Android, en un mot que la page sait traduire. */
    private String nomErreurDictee(int code) {
        switch (code) {
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: return "permission";
            case SpeechRecognizer.ERROR_NO_MATCH:                 return "rien-compris";
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:           return "rien-entendu";
            case SpeechRecognizer.ERROR_NETWORK:
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:          return "reseau";
            case SpeechRecognizer.ERROR_AUDIO:                    return "micro";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:        return "occupe";
            default:                                              return "erreur-" + code;
        }
    }

    /** Exécute une fonction JavaScript de la page, sur le thread UI. Visible du paquet : MajApk s en sert. */
    void appelerJs(final String fonction, final String argJson) {
        final String script = argJson.isEmpty()
            ? fonction + "()"
            : fonction + "(" + JSONObject.quote(argJson) + ")";
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                webView.evaluateJavascript(script, null);
            }
        });
    }

    /**
     * Lit le carnet d'adresses et le transmet à la page.
     * N'est appelé qu'une fois la permission accordée.
     */
    private void envoyerContactsALaPage() {
        JSONArray sortie = new JSONArray();
        Cursor c = null;
        try {
            /*
             * Les e-mails vivent dans une table distincte des numeros :
             * une seule requete ne peut pas ramener les deux. On indexe
             * donc d'abord les adresses par CONTACT_ID, puis on les
             * rattache pendant le parcours des numeros.
             *
             * Sans cette premiere passe, un contact n'etait transmis
             * qu'avec son numero. La detection des inscrits ne pouvait
             * alors rapprocher que par telephone, et un compte cree avec
             * une adresse e-mail restait invisible dans le carnet, sans
             * erreur ni indice.
             */
            java.util.HashMap<String, String> emailsParContact = new java.util.HashMap<>();
            // Mission 169 : la date de naissance du carnet (« anniversaire »), par contact ; la page la lit et la range.
            java.util.HashMap<String, String> annivParContact = new java.util.HashMap<>();
            Cursor ca = null;
            try {
                ca = getContentResolver().query(
                    ContactsContract.Data.CONTENT_URI,
                    new String[] {
                        ContactsContract.CommonDataKinds.Event.CONTACT_ID,
                        ContactsContract.CommonDataKinds.Event.START_DATE
                    },
                    ContactsContract.Data.MIMETYPE + " = ? AND " + ContactsContract.CommonDataKinds.Event.TYPE + " = ?",
                    new String[] {
                        ContactsContract.CommonDataKinds.Event.CONTENT_ITEM_TYPE,
                        String.valueOf(ContactsContract.CommonDataKinds.Event.TYPE_BIRTHDAY)
                    },
                    null
                );
                if (ca != null) {
                    int iId = ca.getColumnIndex(ContactsContract.CommonDataKinds.Event.CONTACT_ID);
                    int iDate = ca.getColumnIndex(ContactsContract.CommonDataKinds.Event.START_DATE);
                    while (ca.moveToNext()) {
                        String id = iId >= 0 ? ca.getString(iId) : null;
                        String date = iDate >= 0 ? ca.getString(iDate) : null;
                        if (id != null && date != null && !date.trim().isEmpty() && !annivParContact.containsKey(id)) {
                            annivParContact.put(id, date.trim());
                        }
                    }
                }
            } catch (Exception ignore) {
                // Pas de dates dans le carnet : les contacts arrivent sans anniversaire.
            } finally {
                if (ca != null) {
                    ca.close();
                }
            }
            Cursor ce = null;
            try {
                ce = getContentResolver().query(
                    ContactsContract.CommonDataKinds.Email.CONTENT_URI,
                    new String[] {
                        ContactsContract.CommonDataKinds.Email.CONTACT_ID,
                        ContactsContract.CommonDataKinds.Email.ADDRESS
                    },
                    null, null, null
                );
                if (ce != null) {
                    int iId = ce.getColumnIndex(ContactsContract.CommonDataKinds.Email.CONTACT_ID);
                    int iAdr = ce.getColumnIndex(ContactsContract.CommonDataKinds.Email.ADDRESS);
                    while (ce.moveToNext()) {
                        String id = iId >= 0 ? ce.getString(iId) : null;
                        String adr = iAdr >= 0 ? ce.getString(iAdr) : null;
                        if (id == null || adr == null || adr.trim().isEmpty()) {
                            continue;
                        }
                        // Premiere adresse rencontree seulement : la
                        // detection n'en exploite qu'une par contact.
                        if (!emailsParContact.containsKey(id)) {
                            emailsParContact.put(id, adr.trim());
                        }
                    }
                }
            } catch (Exception ignore) {
                // Carnet sans e-mails, ou fournisseur restrictif : on
                // continue avec les seuls numeros plutot que d'echouer.
            } finally {
                if (ce != null) {
                    ce.close();
                }
            }

            c = getContentResolver().query(
                ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                new String[] {
                    ContactsContract.CommonDataKinds.Phone.CONTACT_ID,
                    ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                    ContactsContract.CommonDataKinds.Phone.NUMBER
                },
                null, null,
                ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " ASC"
            );
            if (c != null) {
                int iId = c.getColumnIndex(ContactsContract.CommonDataKinds.Phone.CONTACT_ID);
                int iNom = c.getColumnIndex(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME);
                int iTel = c.getColumnIndex(ContactsContract.CommonDataKinds.Phone.NUMBER);
                while (c.moveToNext()) {
                    String nom = iNom >= 0 ? c.getString(iNom) : null;
                    String tel = iTel >= 0 ? c.getString(iTel) : null;
                    String id = iId >= 0 ? c.getString(iId) : null;
                    if (nom == null || nom.trim().isEmpty()) {
                        continue;
                    }
                    String email = id != null ? emailsParContact.get(id) : null;
                    JSONObject o = new JSONObject();
                    o.put("nom", nom.trim());
                    o.put("telephone", tel == null ? "" : tel.trim());
                    o.put("email", email == null ? "" : email);
                    if (id != null && annivParContact.containsKey(id)) {
                        o.put("anniversaire", annivParContact.get(id));   // mission 169
                    }
                    sortie.put(o);
                    if (id != null) {
                        emailsParContact.remove(id);
                    }
                }
            }

            /*
             * Un contact sans numero n'apparait pas dans la table des
             * telephones : sans cette seconde passe, une fiche ne
             * portant qu'une adresse e-mail serait absente du carnet
             * transmis, donc jamais detectee comme inscrite.
             */
            for (java.util.Map.Entry<String, String> reste : emailsParContact.entrySet()) {
                JSONObject o = new JSONObject();
                o.put("nom", reste.getValue());
                o.put("telephone", "");
                o.put("email", reste.getValue());
                if (annivParContact.containsKey(reste.getKey())) {
                    o.put("anniversaire", annivParContact.get(reste.getKey()));   // mission 169
                }
                sortie.put(o);
            }
        } catch (Exception e) {
            appelerJs("tcContactsErreur", e.getClass().getSimpleName());
            return;
        } finally {
            if (c != null) {
                c.close();
            }
        }
        appelerJs("tcContactsRecus", sortie.toString());
    }

    /**
     * Ouvre le sélecteur de comptes Google et transmet le jeton
     * d'identité à la page.
     *
     * Le jeton n'est PAS une preuve en soi côté application : c'est le
     * serveur qui vérifie sa signature contre les clés publiques de
     * Google. Ici on se contente de l'acheminer.
     */
    private void lancerConnexionGoogle() {
        /*
         * GetSignInWithGoogleOption et non GetGoogleIdOption : cette
         * connexion part d'un appui sur un bouton, donc d'un flux
         * explicite. GetGoogleIdOption vise l'affichage automatique en
         * feuille inférieure et renvoie « aucune information
         * d'identification » quand aucun compte n'est déjà autorisé pour
         * l'application — ce qui faisait échouer toute première connexion.
         */
        GetSignInWithGoogleOption option =
            new GetSignInWithGoogleOption.Builder(GOOGLE_CLIENT_ID).build();

        GetCredentialRequest requete = new GetCredentialRequest.Builder()
            .addCredentialOption(option)
            .build();

        CredentialManager gestionnaire = CredentialManager.create(this);
        gestionnaire.getCredentialAsync(
            this,
            requete,
            new CancellationSignal(),
            Executors.newSingleThreadExecutor(),
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse reponse) {
                    try {
                        Credential id = reponse.getCredential();
                        if (id instanceof CustomCredential
                            && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
                                .equals(id.getType())) {
                            GoogleIdTokenCredential g =
                                GoogleIdTokenCredential.createFrom(((CustomCredential) id).getData());
                            // Depose puis livre : si la page n'est pas prete
                            // — activite recreee pendant le selecteur — le
                            // jeton attend au lieu d'etre perdu.
                            jetonGoogleEnAttente = g.getIdToken();
                        } else {
                            erreurGoogleEnAttente = "type_inattendu | " + id.getType();
                        }
                    } catch (Exception e) {
                        erreurGoogleEnAttente = e.getClass().getSimpleName()
                            + " | " + (e.getMessage() == null ? "(sans message)" : e.getMessage());
                    }
                    livrerResultatGoogle();
                }

                @Override
                public void onError(GetCredentialException e) {
                    /*
                     * Le seul nom de classe ne suffit pas a diagnostiquer :
                     * Credential Manager renvoie souvent NoCredential la ou
                     * le vrai probleme est une configuration incorrecte. On
                     * transmet donc aussi le type et le message.
                     * Couvre l'annulation par l'utilisateur, que la page
                     * traite sans afficher d'echec alarmant.
                     */
                    erreurGoogleEnAttente = e.getClass().getSimpleName()
                        + " | " + e.getType()
                        + " | " + (e.getMessage() == null ? "(sans message)" : e.getMessage());
                    livrerResultatGoogle();
                }
            }
        );
    }

    /**
     * Surface exposée à la page. Volontairement minimale : uniquement ce
     * dont l'application a besoin, rien de générique.
     */
    /*
     * Publique volontairement : addJavascriptInterface résout les méthodes
     * par réflexion, et l'invocation peut échouer sur une classe interne
     * privée. Le pont serait alors présent mais inopérant.
     */
    public class PontNatif {

        /** Permet à la page de savoir qu'elle tourne dans l'APK. */
        @JavascriptInterface
        public boolean estNatif() {
            return true;
        }

        /**
         * Mission 166 (Charles, 06/12) : « Imprimer ma semaine » et « Imprimer ma journée ». La WebView n'imprime pas d'elle-même
         * (window.print y est sans effet) : la page prépare sa feuille (feuille de style d'impression), puis appelle ce pont, qui
         * ouvre l'impression du téléphone (imprimante, ou « Enregistrer au format PDF »), en A4.
         */
        @JavascriptInterface
        public void imprimer(final String titre) {
            imprimerSens(titre, "paysage");
        }

        /** La même impression, avec le sens de la feuille : « portrait » (ma journée) ou « paysage » (ma semaine). */
        @JavascriptInterface
        public void imprimerSens(final String titre, final String sens) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        android.print.PrintManager pm = (android.print.PrintManager) getSystemService(Context.PRINT_SERVICE);
                        if (pm == null || webView == null) return;
                        String nom = (titre == null || titre.trim().isEmpty()) ? "TimeCool" : titre.trim();
                        final android.print.PrintDocumentAdapter base = webView.createPrintDocumentAdapter(nom);
                        // La page garde sa feuille jusqu'à la fin réelle de l'impression : onFinish le lui dit (tcFinImpression166).
                        android.print.PrintDocumentAdapter adaptateur = new android.print.PrintDocumentAdapter() {
                            @Override
                            public void onStart() { base.onStart(); }
                            @Override
                            public void onLayout(android.print.PrintAttributes ancien, android.print.PrintAttributes nouveau,
                                    android.os.CancellationSignal signal, LayoutResultCallback rappel, android.os.Bundle extras) {
                                base.onLayout(ancien, nouveau, signal, rappel, extras);
                            }
                            @Override
                            public void onWrite(android.print.PageRange[] pages, android.os.ParcelFileDescriptor destination,
                                    android.os.CancellationSignal signal, WriteResultCallback rappel) {
                                base.onWrite(pages, destination, signal, rappel);
                            }
                            @Override
                            public void onFinish() {
                                base.onFinish();
                                if (webView != null) webView.post(new Runnable() {
                                    @Override
                                    public void run() {
                                        webView.evaluateJavascript("window.tcFinImpression166 && window.tcFinImpression166()", null);
                                    }
                                });
                            }
                        };
                        android.print.PrintAttributes.MediaSize a4 = "portrait".equals(sens)
                                ? android.print.PrintAttributes.MediaSize.ISO_A4
                                : android.print.PrintAttributes.MediaSize.ISO_A4.asLandscape();
                        android.print.PrintAttributes attributs = new android.print.PrintAttributes.Builder()
                                .setMediaSize(a4)
                                .build();
                        pm.print(nom, adaptateur, attributs);
                    } catch (Exception e) {
                        android.util.Log.w("TimeCool", "Impression impossible", e);
                    }
                }
            });
        }

        /**
         * Mission 218 (Charles, 26/12) : « 🎁 Inviter un ami ». La WebView n'a pas navigator.share : ce pont ouvre le partage
         * du téléphone (WhatsApp, SMS, e-mail…) avec le message déjà écrit.
         */
        @JavascriptInterface
        public void partagerTexte(final String texte) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        Intent envoi = new Intent(Intent.ACTION_SEND);
                        envoi.setType("text/plain");
                        envoi.putExtra(Intent.EXTRA_TEXT, texte == null ? "" : texte);
                        startActivity(Intent.createChooser(envoi, "Inviter un ami"));
                    } catch (Exception e) {
                        android.util.Log.w("TimeCool", "Partage impossible", e);
                    }
                }
            });
        }

        /**
         * Canal de distribution de cette appli : « site » (APK de timecool.fr,
         * mise a jour integree) ou « play » (Google Play, qui fait lui-meme
         * les mises a jour). Mission 79 : la page n affiche rien de la mise a
         * jour integree quand ce canal vaut « play ».
         */
        @JavascriptInterface
        public String canal() {
            return BuildConfig.CANAL;
        }

        /**
         * Version et horodatage du build réellement installé, pour que
         * la page ne les affiche jamais codés en dur — versionName et
         * BUILD_TIME viennent tous deux du CI (voir build.gradle et
         * build-apk.yml) et changent automatiquement à chaque publication.
         */
        @JavascriptInterface
        public String obtenirInfosVersion() {
            JSONObject infos = new JSONObject();
            try {
                infos.put("version", BuildConfig.VERSION_NAME);
                infos.put("versionCode", BuildConfig.VERSION_CODE);
                infos.put("buildTime", BuildConfig.BUILD_TIME);
            } catch (Exception e) {
                // JSONObject.put ne lève que sur une clé absente : ne peut pas arriver ici.
            }
            return infos.toString();
        }

        /**
         * Demande l'accès aux contacts, puis les transmet.
         * La page reçoit le résultat via tcContactsRecus / tcContactsRefuses.
         */
        /**
         * Lance la connexion Google. La page reçoit le résultat via
         * tcGoogleJeton ou tcGoogleErreur.
         */
        /**
         * La dictee native est-elle utilisable ici ?
         *
         * La page s'en sert pour choisir : dans la WebView, l'API vocale
         * du web existe mais ne produit jamais rien.
         */
        @JavascriptInterface
        public boolean dicteeDisponible() {
            return SpeechRecognizer.isRecognitionAvailable(MainActivity.this);
        }

        /**
         * Ecoute et transcrit. La page recoit tcDicteePartielle au fil de
         * la parole, puis tcDicteeFinale ou tcDicteeErreur.
         */
        @JavascriptInterface
        public void demarrerDictee(final String langue) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    demarrerDicteeInterne(langue);
                }
            });
        }

        @JavascriptInterface
        public void arreterDictee() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    arreterDicteeInterne();
                }
            });
        }

        @JavascriptInterface
        public void connexionGoogle() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    lancerConnexionGoogle();
                }
            });
        }

        @JavascriptInterface
        public void demanderContacts() {
            if (checkSelfPermission(android.Manifest.permission.READ_CONTACTS)
                    == PackageManager.PERMISSION_GRANTED) {
                envoyerContactsALaPage();
            } else {
                requestPermissions(
                    new String[] { android.Manifest.permission.READ_CONTACTS },
                    REQ_CONTACTS
                );
            }
        }

        /**
         * Écrit réellement un fichier dans le dossier Téléchargements et
         * livre le résultat à la page via tcExportFichierResultat.
         *
         * Avant ce pont, "Sauvegarder mes clés" reposait sur <a download>
         * pointant vers une URL blob: — un mécanisme purement navigateur.
         * Dans la WebView, aucun DownloadListener n'était enregistré et
         * WebView ne sait de toute façon pas résoudre un blob: en dehors
         * d'un vrai navigateur : le clic ne déclenchait donc AUCUNE
         * écriture, mais le message de succès s'affichait quand même —
         * il ne dépendait que du clic JS, jamais d'une confirmation réelle.
         */
        /**
         * Ouvre un document d'un rendez-vous (PDF, image, Word...) avec l'application
         * du téléphone qui sait le lire. La WebView ne sait ni ouvrir une fenêtre
         * vide ni afficher un blob: : la page lit le contenu puis le passe ici ;
         * il est posé dans le cache (documents/), jamais dans les Téléchargements,
         * et donné par le FileProvider à un Intent ACTION_VIEW.
         *
         * Rappelle tcOuvertureDocumentResultat(true/false). false quand rien ne
         * s'est passé (écriture impossible, aucune application capable) : la page
         * ne doit jamais dire qu'un document est ouvert s'il ne l'est pas.
         */
        @JavascriptInterface
        public void ouvrirDocument(final String nomFichier,
                                   final String contenuBase64,
                                   final String mime) {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    boolean ok = false;
                    try {
                        byte[] donnees = Base64.decode(contenuBase64, Base64.DEFAULT);
                        File dossier = new File(getCacheDir(), "documents");
                        if (!dossier.exists() && !dossier.mkdirs()) {
                            throw new java.io.IOException("dossier des documents impossible a creer");
                        }
                        // Le nom reste lisible dans l'application qui ouvre (accents compris),
                        // sans séparateur de chemin ni nom caché.
                        String nomSur = nomFichier == null ? "" : nomFichier.replaceAll("[^\\p{L}\\p{N}._ -]", "_").trim();
                        if (nomSur.isEmpty() || nomSur.startsWith(".")) {
                            nomSur = "document" + nomSur;
                        }
                        File fichier = new File(dossier, nomSur);
                        try (FileOutputStream sortie = new FileOutputStream(fichier)) {
                            sortie.write(donnees);
                        }
                        Uri uri = androidx.core.content.FileProvider.getUriForFile(
                            MainActivity.this, getPackageName() + ".fileprovider", fichier);
                        Intent i = new Intent(Intent.ACTION_VIEW);
                        i.setDataAndType(uri, (mime == null || mime.isEmpty()) ? "*/*" : mime);
                        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        // Aucune application capable : ActivityNotFoundException, donc false.
                        startActivity(i);
                        ok = true;
                    } catch (Exception e) {
                        ok = false;
                    }
                    appelerJs("tcOuvertureDocumentResultat", ok ? "true" : "false");
                }
            }).start();
        }

        /**
         * Efface les copies déchiffrées posées dans cache/documents/ par
         * ouvrirDocument(). Appelé par la page à la déconnexion
         * (tcViderDonneesDuCompte) : les documents d'un compte ne restent pas
         * lisibles sur l'appareil une fois la session fermée.
         */
        @JavascriptInterface
        public void viderDocumentsOuverts() {
            viderDocumentsOuvertsReellement();
        }

        @JavascriptInterface
        public void ecrireFichierTelechargement(final String nomFichier,
                                                 final String contenuBase64,
                                                 final String mime) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q
                            && checkSelfPermission(android.Manifest.permission.WRITE_EXTERNAL_STORAGE)
                                != PackageManager.PERMISSION_GRANTED) {
                        exportEnAttenteNom = nomFichier;
                        exportEnAttenteContenu = contenuBase64;
                        exportEnAttenteMime = mime;
                        requestPermissions(
                            new String[] { android.Manifest.permission.WRITE_EXTERNAL_STORAGE },
                            REQ_EXPORT_FICHIER
                        );
                        return;
                    }
                    boolean ok = ecrireFichierReellement(nomFichier, contenuBase64, mime);
                    appelerJs("tcExportFichierResultat", ok ? "true" : "false");
                }
            });
        }

        /**
         * Propose d'enregistrer l'identifiant et le mot de passe dans le
         * gestionnaire d'identifiants système — même bibliothèque que la
         * connexion Google (Credential Manager), mais CreatePasswordRequest
         * plutôt que GetCredentialRequest : on y dépose un identifiant au
         * lieu d'y en lire un.
         *
         * Purement une proposition à l'utilisateur, portée par la boîte
         * système elle-même : un refus, une fermeture ou une erreur n'a
         * aucune conséquence applicative, la connexion a déjà réussi avant
         * cet appel. Rien n'est donc remonté à la page dans ces cas.
         */
        @JavascriptInterface
        public void enregistrerIdentifiants(final String identifiant, final String motDePasse) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    CreatePasswordRequest requete = new CreatePasswordRequest(identifiant, motDePasse);
                    CredentialManager gestionnaire = CredentialManager.create(MainActivity.this);
                    gestionnaire.createCredentialAsync(
                        MainActivity.this,
                        requete,
                        new CancellationSignal(),
                        Executors.newSingleThreadExecutor(),
                        new CredentialManagerCallback<CreateCredentialResponse, CreateCredentialException>() {
                            @Override
                            public void onResult(CreateCredentialResponse reponse) {
                                // Rien à faire : la boîte système a déjà tout géré.
                            }

                            @Override
                            public void onError(CreateCredentialException e) {
                                // Refus, fermeture ou absence de gestionnaire compatible —
                                // pas une erreur applicative, rien à signaler à la page.
                            }
                        }
                    );
                }
            });
        }

        /**
         * La connexion biométrique repose sur android.hardware.biometrics.*
         * et android.security.keystore.*, absentes avant Android 11 (API 30) —
         * voir BiometrieR ci-dessous pour pourquoi ce contrôle doit rester
         * ici plutôt que dans la classe qui les utilise réellement.
         */
        /**
         * Telecharge l'APK indique et ouvre l'installateur d'Android.
         *
         * Le telechargement se fait hors du fil principal : sur reseau
         * lent il bloquerait l'interface plusieurs secondes. La page est
         * informee de l'avancement, puis du resultat, car un echec
         * silencieux laisserait l'utilisateur devant un bouton sans effet.
         */
        @JavascriptInterface
        public void telechargerEtInstallerMaj(final String url) {
            // Mission 79 : MajApk est propre a chaque variante (src/site, src/play) ;
            // celui de la version Google Play ne telecharge ni n installe rien.
            MajApk.lancer(MainActivity.this, url);
        }

        /**
         * Les notifications sont-elles autorisees pour l application ?
         * Avant Android 13 la question ne se pose pas.
         */
        @JavascriptInterface
        public boolean notificationsAutorisees() {
            if (Build.VERSION.SDK_INT < 33) {
                return true;
            }
            return checkSelfPermission("android.permission.POST_NOTIFICATIONS")
                == PackageManager.PERMISSION_GRANTED;
        }

        @JavascriptInterface
        public void demanderPermissionNotifications() {
            if (Build.VERSION.SDK_INT < 33 || notificationsAutorisees()) {
                appelerJs("tcNotificationsReponse", "true");
                return;
            }
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    requestPermissions(
                        new String[] { "android.permission.POST_NOTIFICATIONS" },
                        REQ_NOTIFICATIONS
                    );
                }
            });
        }

        /**
         * Programme les rappels des prochains rendez-vous.
         *
         * `rappelsJson` : tableau d objets { id, quand (ms), titre, texte }.
         * Toute programmation precedente est annulee d abord : sans cela
         * un rendez-vous deplace declencherait deux notifications, a
         * l ancienne et a la nouvelle heure.
         */
        @JavascriptInterface
        public void programmerRappels(final String rappelsJson, final boolean silencieux) {
            try {
                annulerRappels();

                JSONArray liste = new JSONArray(rappelsJson);
                android.app.AlarmManager alarmes =
                    (android.app.AlarmManager) getSystemService(ALARM_SERVICE);
                if (alarmes == null) {
                    return;
                }

                // Une alarme exacte demande une permission qui peut etre
                // refusee. Plutot que d abandonner le rappel, on se rabat
                // sur une alarme approchee : quelques minutes de decalage
                // valent mieux qu aucun rappel.
                boolean exactPossible = true;
                if (Build.VERSION.SDK_INT >= 31) {
                    exactPossible = alarmes.canScheduleExactAlarms();
                }

                int programmes = 0;
                long maintenant = System.currentTimeMillis();
                for (int i = 0; i < liste.length() && i < 60; i++) {
                    JSONObject r = liste.getJSONObject(i);
                    long quand = r.optLong("quand", 0L);
                    // Un rappel deja passe ne doit pas se declencher
                    // immediatement au prochain enregistrement.
                    if (quand <= maintenant) {
                        continue;
                    }

                    Intent i2 = new Intent(MainActivity.this, RappelReceiver.class);
                    i2.putExtra(RappelReceiver.EXTRA_ID, r.optInt("id", i));
                    i2.putExtra(RappelReceiver.EXTRA_TITRE, r.optString("titre", ""));
                    i2.putExtra(RappelReceiver.EXTRA_TEXTE, r.optString("texte", ""));
                    i2.putExtra(RappelReceiver.EXTRA_SILENCIEUX, silencieux);

                    PendingIntent pi = PendingIntent.getBroadcast(
                        MainActivity.this, r.optInt("id", i), i2,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                    );

                    if (exactPossible) {
                        alarmes.setExactAndAllowWhileIdle(
                            android.app.AlarmManager.RTC_WAKEUP, quand, pi);
                    } else {
                        alarmes.setWindow(
                            android.app.AlarmManager.RTC_WAKEUP, quand, 600000L, pi);
                    }
                    idsRappels.add(r.optInt("id", i));
                    programmes++;
                }
                appelerJs("tcRappelsProgrammes", String.valueOf(programmes));
            } catch (Exception e) {
                appelerJs("tcRappelsEchec", e.getClass().getSimpleName());
            }
        }

        /** Annule tous les rappels precedemment programmes. */
        @JavascriptInterface
        public void annulerRappels() {
            android.app.AlarmManager alarmes =
                (android.app.AlarmManager) getSystemService(ALARM_SERVICE);
            if (alarmes == null) {
                return;
            }
            for (Integer id : idsRappels) {
                Intent i = new Intent(MainActivity.this, RappelReceiver.class);
                PendingIntent pi = PendingIntent.getBroadcast(
                    MainActivity.this, id, i,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );
                alarmes.cancel(pi);
            }
            idsRappels.clear();
        }

        @JavascriptInterface
        public boolean biometrieDisponible() {
            return Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && BiometrieR.disponible(MainActivity.this);
        }

        @JavascriptInterface
        public void activerBiometrie(final String jeton) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
                appelerJs("tcBiometrieActivation", "false");
                return;
            }
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    BiometrieR.activer(MainActivity.this, jeton);
                }
            });
        }

        @JavascriptInterface
        public void desactiverBiometrie() {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                BiometrieR.desactiver(MainActivity.this);
            }
        }

        @JavascriptInterface
        public void deverrouillerBiometrie() {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
                appelerJs("tcBiometrieEchec", "");
                return;
            }
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    BiometrieR.deverrouiller(MainActivity.this);
                }
            });
        }
    }

    /**
     * Regroupe tout ce qui touche à android.hardware.biometrics.* et
     * android.security.keystore.* — classes absentes avant Android 11
     * (API 30), qui casseraient le chargement de l'application sur un
     * appareil plus ancien si elles étaient référencées directement
     * dans PontNatif : le vérificateur de classes d'Android peut
     * résoudre les classes référencées par une méthode même sur un
     * chemin jamais emprunté. Isolées dans leur propre classe, elles ne
     * sont chargées que si cette classe l'est elle-même — jamais avant
     * le contrôle Build.VERSION.SDK_INT fait par chaque appelant.
     *
     * Le jeton de session (pas le mot de passe) est chiffré par une clé
     * conservée dans l'Android Keystore, configurée pour n'être
     * utilisable qu'après une authentification biométrique fraîche
     * (setUserAuthenticationRequired + setUserAuthenticationParameters).
     * Le déchiffrement, donc la reconnexion, n'est ainsi possible qu'en
     * repassant par une empreinte ou un visage reconnu par le capteur —
     * jamais en lisant simplement le fichier de préférences.
     */
    private static final class BiometrieR {

        static boolean disponible(Context contexte) {
            BiometricManager gestionnaire = contexte.getSystemService(BiometricManager.class);
            if (gestionnaire == null) {
                return false;
            }
            return gestionnaire.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                == BiometricManager.BIOMETRIC_SUCCESS;
        }

        private static SecretKey obtenirOuCreerCle() throws Exception {
            KeyStore magasin = KeyStore.getInstance("AndroidKeyStore");
            magasin.load(null);
            if (magasin.containsAlias(ALIAS_CLE_BIOMETRIE)) {
                return (SecretKey) magasin.getKey(ALIAS_CLE_BIOMETRIE, null);
            }
            KeyGenParameterSpec spec = new KeyGenParameterSpec.Builder(
                    ALIAS_CLE_BIOMETRIE,
                    KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setUserAuthenticationRequired(true)
                .setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG)
                .build();
            KeyGenerator generateur = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            generateur.init(spec);
            return generateur.generateKey();
        }

        /**
         * Premier réglage : authentifie, puis chiffre et dépose le jeton
         * fourni. Répondu à la page via tcBiometrieActivation(true|false).
         */
        static void activer(final MainActivity activite, final String jeton) {
            try {
                SecretKey cle = obtenirOuCreerCle();
                final Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.ENCRYPT_MODE, cle);

                BiometricPrompt.Builder builder = new BiometricPrompt.Builder(activite)
                    .setTitle("Activer la connexion biométrique")
                    .setSubtitle("Confirme ton identité pour protéger ta prochaine connexion rapide")
                    .setNegativeButton("Annuler", activite.getMainExecutor(), new android.content.DialogInterface.OnClickListener() {
                        @Override
                        public void onClick(android.content.DialogInterface dialogue, int bouton) {
                            activite.appelerJs("tcBiometrieActivation", "false");
                        }
                    })
                    .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG);

                builder.build().authenticate(
                    new BiometricPrompt.CryptoObject(cipher),
                    new CancellationSignal(),
                    activite.getMainExecutor(),
                    new BiometricPrompt.AuthenticationCallback() {
                        @Override
                        public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult resultat) {
                            try {
                                Cipher c = resultat.getCryptoObject().getCipher();
                                byte[] chiffre = c.doFinal(jeton.getBytes("UTF-8"));
                                byte[] iv = c.getIV();
                                SharedPreferences prefs = activite.getSharedPreferences(PREFS_BIOMETRIE, Context.MODE_PRIVATE);
                                prefs.edit()
                                    .putString("jeton_chiffre", Base64.encodeToString(chiffre, Base64.NO_WRAP))
                                    .putString("iv", Base64.encodeToString(iv, Base64.NO_WRAP))
                                    .apply();
                                activite.appelerJs("tcBiometrieActivation", "true");
                            } catch (Exception e) {
                                activite.appelerJs("tcBiometrieActivation", "false");
                            }
                        }

                        @Override
                        public void onAuthenticationError(int codeErreur, CharSequence messageErreur) {
                            activite.appelerJs("tcBiometrieActivation", "false");
                        }

                        @Override
                        public void onAuthenticationFailed() {
                            // Empreinte non reconnue : le prompt système reste ouvert
                            // pour un nouvel essai, rien à faire ici.
                        }
                    }
                );
            } catch (Exception e) {
                activite.appelerJs("tcBiometrieActivation", "false");
            }
        }

        /** Synchrone et sans prompt : supprime la clé et le jeton chiffré déposé. */
        static void desactiver(MainActivity activite) {
            try {
                KeyStore magasin = KeyStore.getInstance("AndroidKeyStore");
                magasin.load(null);
                if (magasin.containsAlias(ALIAS_CLE_BIOMETRIE)) {
                    magasin.deleteEntry(ALIAS_CLE_BIOMETRIE);
                }
            } catch (Exception e) {
                // Au pire la clé orpheline sera simplement recréée à la prochaine activation.
            }
            activite.getSharedPreferences(PREFS_BIOMETRIE, Context.MODE_PRIVATE).edit().clear().apply();
        }

        /**
         * Authentifie puis déchiffre le jeton déposé lors de activer().
         * Répond via tcBiometrieDeverrouille(jeton) ou tcBiometrieEchec().
         */
        static void deverrouiller(final MainActivity activite) {
            SharedPreferences prefs = activite.getSharedPreferences(PREFS_BIOMETRIE, Context.MODE_PRIVATE);
            final String jetonChiffreB64 = prefs.getString("jeton_chiffre", null);
            String ivB64 = prefs.getString("iv", null);
            if (jetonChiffreB64 == null || ivB64 == null) {
                activite.appelerJs("tcBiometrieEchec", "");
                return;
            }
            try {
                SecretKey cle = obtenirOuCreerCle();
                byte[] iv = Base64.decode(ivB64, Base64.NO_WRAP);
                final Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.DECRYPT_MODE, cle, new GCMParameterSpec(128, iv));

                BiometricPrompt.Builder builder = new BiometricPrompt.Builder(activite)
                    .setTitle("Déverrouiller TimeCool")
                    .setSubtitle("Confirme ton identité pour te reconnecter")
                    .setNegativeButton("Annuler", activite.getMainExecutor(), new android.content.DialogInterface.OnClickListener() {
                        @Override
                        public void onClick(android.content.DialogInterface dialogue, int bouton) {
                            activite.appelerJs("tcBiometrieEchec", "");
                        }
                    })
                    .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG);

                builder.build().authenticate(
                    new BiometricPrompt.CryptoObject(cipher),
                    new CancellationSignal(),
                    activite.getMainExecutor(),
                    new BiometricPrompt.AuthenticationCallback() {
                        @Override
                        public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult resultat) {
                            try {
                                Cipher c = resultat.getCryptoObject().getCipher();
                                byte[] chiffre = Base64.decode(jetonChiffreB64, Base64.NO_WRAP);
                                byte[] jetonBrut = c.doFinal(chiffre);
                                activite.appelerJs("tcBiometrieDeverrouille", new String(jetonBrut, "UTF-8"));
                            } catch (Exception e) {
                                activite.appelerJs("tcBiometrieEchec", "");
                            }
                        }

                        @Override
                        public void onAuthenticationError(int codeErreur, CharSequence messageErreur) {
                            activite.appelerJs("tcBiometrieEchec", "");
                        }

                        @Override
                        public void onAuthenticationFailed() {
                            // Empreinte non reconnue : le prompt système reste ouvert pour un nouvel essai.
                        }
                    }
                );
            } catch (Exception e) {
                activite.appelerJs("tcBiometrieEchec", "");
            }
        }
    }

    /**
     * Décode le contenu base64 et l'écrit dans le dossier public
     * Téléchargements. À partir d'Android 10 (Q), via MediaStore — aucune
     * permission requise. En dessous, écriture directe dans le dossier
     * public (permission déjà vérifiée par l'appelant).
     */
    /**
     * Supprime chaque fichier de cache/documents/ (jamais le dossier maj/ ni le
     * reste du cache), hors du fil principal ; un fichier encore ouvert par une
     * autre application est simplement ignoré, l'application ne s'en plaint pas.
     */
    private void viderDocumentsOuvertsReellement() {
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    File dossier = new File(getCacheDir(), "documents");
                    File[] fichiers = dossier.listFiles();
                    if (fichiers == null) {
                        return;
                    }
                    for (File f : fichiers) {
                        if (f.isFile()) {
                            f.delete();
                        }
                    }
                } catch (Exception e) {
                    // Rien à signaler : le cache sera de toute façon nettoyé par Android.
                }
            }
        }).start();
    }

    private boolean ecrireFichierReellement(String nomFichier, String contenuBase64, String mime) {
        byte[] donnees;
        try {
            donnees = Base64.decode(contenuBase64, Base64.DEFAULT);
        } catch (Exception e) {
            return false;
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues valeurs = new ContentValues();
                valeurs.put(MediaStore.Downloads.DISPLAY_NAME, nomFichier);
                valeurs.put(MediaStore.Downloads.MIME_TYPE, mime);
                valeurs.put(MediaStore.Downloads.IS_PENDING, 1);
                Uri uri = getContentResolver().insert(
                    MediaStore.Downloads.EXTERNAL_CONTENT_URI, valeurs);
                if (uri == null) {
                    return false;
                }
                try (OutputStream sortie = getContentResolver().openOutputStream(uri)) {
                    if (sortie == null) {
                        return false;
                    }
                    sortie.write(donnees);
                }
                valeurs.clear();
                valeurs.put(MediaStore.Downloads.IS_PENDING, 0);
                getContentResolver().update(uri, valeurs, null, null);
                return true;
            } else {
                File dossier = Environment.getExternalStoragePublicDirectory(
                    Environment.DIRECTORY_DOWNLOADS);
                if (!dossier.exists() && !dossier.mkdirs()) {
                    return false;
                }
                File fichier = new File(dossier, nomFichier);
                try (FileOutputStream sortie = new FileOutputStream(fichier)) {
                    sortie.write(donnees);
                }
                return true;
            }
        } catch (Exception e) {
            return false;
        }
    }

    @Override
    protected void onDestroy() {
        // Le micro reste tenu par l'application si on ne le rend pas.
        arreterDicteeInterne();
        // Sans cette liberation, la reference statique retiendrait
        // l'activite detruite en memoire.
        if (instanceCourante == this) {
            instanceCourante = null;
        }
        super.onDestroy();
    }

    /*
     * Mission 79 : a partir du niveau d API 35 (Google Play exige 36), Android 15
     * et plus dessinent l appli sous les barres systeme et ne redimensionnent plus
     * la fenetre pour le clavier (adjustResize n agit plus). On rend la place
     * nous-memes : barres, encoche et clavier deviennent une marge autour de la
     * WebView. Sous ce niveau (version site, ciblee 34), rien n est pose :
     * l affichage reste exactement celui d avant.
     */
    private void installerBordABord() {
        if (Build.VERSION.SDK_INT < 35 || getApplicationInfo().targetSdkVersion < 35) return;
        View racine = findViewById(R.id.racine);
        racine.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets marges) {
                android.graphics.Insets m = marges.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(m.left, m.top, m.right, m.bottom);
                return WindowInsets.CONSUMED;
            }
        });
    }

    /** Mission 79 : le geste retour suit l historique de la WebView (niveau 36). */
    private void majRetourPredictif() {
        if (retourPredictif != null) {
            ((RetourPredictif) retourPredictif).mettreAJour();
        }
    }

    @Override
    public void onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        webView.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        webView.onResume();
    }
}
