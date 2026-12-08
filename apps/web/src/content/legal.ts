/**
 * Testi legali pubblici (Informativa privacy e Termini di servizio) in italiano
 * e inglese.
 *
 * Stanno qui e non nei file i18n perché sono documenti lunghi con caratteri
 * (es. "@" negli indirizzi email) che la sintassi dei messaggi vue-i18n
 * interpreterebbe in modo speciale. La reattività alla lingua è gestita dalle
 * pagine leggendo `legalContent[locale]`.
 */

export type SupportedLegalLocale = 'it' | 'en';

export interface LegalSection {
  title: string;
  /** Paragrafi separati da una riga vuota; le righe con "• " sono elenchi. */
  body: string;
}

export interface LegalDocument {
  title: string;
  updated: string;
  sections: LegalSection[];
}

export interface LegalContent {
  privacy: LegalDocument;
  terms: LegalDocument;
}

const it: LegalContent = {
  privacy: {
    title: 'Informativa sul trattamento dei dati personali',
    updated: 'Ultimo aggiornamento: 8 dicembre 2026 (rev. 5)',
    sections: [
      {
        title: '1. Titolare del trattamento',
        body: `Il Titolare del trattamento dei dati personali è Gabriele Pili, persona fisica, con sede in Italia.\n\nContatto per la privacy e per l'esercizio dei diritti: ghibiri@gmail.com.\n\nNon è stato designato un Responsabile della protezione dei dati (DPO), non ricorrendone i presupposti previsti dall'art. 37 GDPR. Le richieste sono gestite direttamente dal Titolare all'indirizzo indicato.`,
      },
      {
        title: '2. Categorie di dati trattati',
        body: `Glicemate tratta le seguenti categorie di dati:\n\n• Dati di account: indirizzo email, nome utente, nome visualizzato, lingua e fuso orario. La password è conservata esclusivamente come impronta crittografica (hash Argon2id). Se richiedi il cambio email, il nuovo indirizzo resta in attesa di conferma e viene conservato come "pending" fino alla verifica.\n• Dati relativi alla salute (categoria particolare, art. 9 GDPR): valori glicemici in mg/dL importati dal provider dell'utente; dosi di insulina; carboidrati; note testuali; dati su sensori e penne di insulina (dispositivi) e relative scadenze.\n• Dati derivati e report: statistiche calcolate nel browser (media, tempo nel target, variabilità, GMI stimata, copertura del dato) e profilo medio; i file CSV/PDF sono generati su richiesta e non vengono conservati sui server.\n• Dati di connessione al provider glicemico: indirizzo del server e credenziali fornite dall'utente, conservate cifrate (AES-256-GCM).\n• Dati di sicurezza e tecnici: sessioni (indirizzo IP, user agent, date di accesso), data dell'ultimo accesso e dell'ultimo accesso caregiver per la retention, log di audit delle operazioni sensibili e degli accessi caregiver, preferenze di notifica, storico degli avvisi (solo esito tecnico, senza valori glicemici), eventuale secondo fattore di autenticazione (2FA).\n• Dati per le notifiche: sottoscrizioni push del dispositivo (endpoint e chiavi di cifratura).\n• Dati di condivisione: indirizzo email del caregiver invitato e stato dell'invito.\n• Segnalazioni di sicurezza: nome ed email di contatto, categoria, descrizione, URL, passi di riproduzione, indirizzo IP e user agent, inviati volontariamente dal modulo /security/report. Non richiediamo dati sanitari.\n• Dati di utilizzo (statistiche): informazioni aggregate e anonime sulle visite (pagine viste, provenienza, tipo di dispositivo e browser) raccolte senza cookie e senza identificatori personali tramite il software di analisi self-hosted Umami, ospitato su infrastruttura del Titolare (analytics.ghibiri.it).\n\nNon sono trattati dati di profilazione pubblicitaria né dati non necessari alle finalità indicate.`,
      },
      {
        title: '3. Finalita\u2019 e base giuridica',
        body: `I dati sono trattati per le seguenti finalità, ciascuna con la relativa base giuridica:\n\n• Erogazione del servizio (creazione e gestione dell'account, sincronizzazione delle letture, registro di insulina, carboidrati e note, gestione dei dispositivi, notifiche): esecuzione del contratto o misure precontrattuali \u2014 art. 6, par. 1, lett. b) GDPR.\n• Trattamento dei dati relativi alla salute: consenso esplicito dell'interessato \u2014 art. 9, par. 2, lett. a) GDPR.\n• Sicurezza del servizio, prevenzione di abusi e tenuta dei log di audit: legittimo interesse del Titolare \u2014 art. 6, par. 1, lett. f) GDPR.\n• Adempimento di obblighi di legge e gestione delle richieste dell'interessato: obbligo legale \u2014 art. 6, par. 1, lett. c) GDPR.\n• Raccolta di statistiche di utilizzo in forma aggregata e anonima, per migliorare il servizio: legittimo interesse del Titolare \u2014 art. 6, par. 1, lett. f) GDPR.\n\nIl servizio non utilizza i dati per finalità di marketing o di profilazione.`,
      },
      {
        title: '4. Consenso ai dati relativi alla salute e revoca',
        body: `I dati relativi alla salute sono trattati solo previo consenso esplicito, specifico e informato, prestato in fase di registrazione tramite un'apposita casella separata dalle altre accettazioni.\n\nIl consenso è revocabile in qualsiasi momento dalle Impostazioni dell'account (sezione Consenso ai dati sanitari). In caso di revoca, Glicemate cessa di raccogliere nuovi dati sanitari: non sono più possibili nuove sincronizzazioni dal provider glicemico né l'inserimento di nuove dosi, carboidrati o note. I dati già raccolti restano conservati, salvo cancellazione dell'account, e la revoca non pregiudica la liceità del trattamento effettuato prima della revoca stessa. Gli account visualizzatore (caregiver) non prestano il consenso ai dati sanitari per dati propri: accedono in sola lettura ai dati condivisi dall'utente proprietario, sulla base del consenso e della condivisione di quest'ultimo. Se un caregiver decide di passare a un account proprietario, presta un nuovo consenso esplicito e separato al trattamento dei propri dati sanitari.`,
      },
      {
        title: '5. Destinatari e terze parti',
        body: `Glicemate opera su infrastruttura propria. I dati possono essere comunicati ai seguenti soggetti, nella misura necessaria:\n\n• Provider glicemico scelto dall'utente (es. Gluroo/Nightscout): è un servizio di terze parti a cui l'utente autorizza l'accesso tramite le proprie credenziali. Se l'utente usa FreeStyle Libre, Gluroo può leggere i dati da LibreLinkUp/Abbott: Abbott, LibreLinkUp e Gluroo sono servizi terzi autonomi, non affiliati a Glicemate; Glicemate non riceve le credenziali Abbott o LibreLinkUp e si limita a leggere dall'endpoint Gluroo Global Connect configurato dall'utente. Glicemate non è affiliata a Gluroo e non è responsabile dei dati in esso contenuti né della sua disponibilità.\n• Fornitore del servizio di posta elettronica (email transazionali: conferma account, reimpostazione password, inviti, avvisi): attualmente Brevo, con server nell'Unione Europea, nominato responsabile del trattamento ex art. 28 GDPR. Le email non contengono dati sanitari.\n• Servizio di Web Push del produttore del browser (Google, Apple, Mozilla): utilizzato per recapitare le notifiche push. Il contenuto delle notifiche è generico e non include valori clinici.\n• Fornitore di rete e sicurezza per l'esposizione del sito (es. Cloudflare): può trattare dati tecnici di connessione (indirizzo IP) come responsabile del trattamento.\n\nNon avviene alcuna cessione dei dati a terzi per finalità di marketing. Le statistiche di utilizzo sono raccolte con Umami, software di analisi self-hosted sull'infrastruttura del Titolare (analytics.ghibiri.it): non si tratta di un servizio di terze parti e i dati non vengono comunicati a soggetti esterni. Non sono impiegati tracker pubblicitari né font esterni.`,
      },
      {
        title: '6. Trasferimenti verso Paesi terzi',
        body: `L'infrastruttura principale, il servizio di statistica self-hosted e il fornitore di posta elettronica risiedono nell'Unione Europea.\n\nSe l'utente collega LibreLinkUp/Gluroo, Abbott e Gluroo possono trattare dati anche fuori dall'UE secondo le rispettive informative e garanzie; Glicemate non controlla tali fornitori e riceve solo la copia necessaria alla sincronizzazione.\n\nI servizi di Web Push sono erogati dall'infrastruttura del produttore del browser dell'utente (es. Google, Apple): in quanto tali possono comportare trasferimenti di dati tecnici verso Paesi extra-UE, sulla base delle garanzie adottate da tali fornitori (es. clausole contrattuali standard). Il Titolare non sceglie né controlla tali fornitori.`,
      },
      {
        title: '7. Periodo di conservazione',
        body: `I dati sono conservati per il tempo strettamente necessario alle finalità indicate:\n\n• Dati di account e dati sanitari: fino alla cancellazione dell'account. La cancellazione dell'account comporta l'eliminazione definitiva di tutti i dati collegati (letture, eventi, dispositivi, notifiche, condivisioni e consensi).\n• Sessioni: fino a scadenza (massimo 30 giorni) o revoca.
• Account verificati inattivi: dopo 90 giorni senza accesso sospendiamo la sincronizzazione con il provider e le notifiche; a 18 mesi inviamo un primo avviso, circa 30 giorni prima dei 24 mesi un ultimo avviso e a 24 mesi cancelliamo l'account e i dati collegati. L'accesso del caregiver ai dati condivisi conta come attività; l'utente può esportare i dati o accedere per riattivare l'account.
• Storico avvisi: 90 giorni, salvo cancellazione anticipata.\n• Token monouso (verifica email, reimpostazione password, inviti): fino a scadenza (24 ore, 60 minuti, 7 giorni) o al consumo.\n• Account mai verificati: eliminati trascorsi 7 giorni dalla registrazione.\n• Log di audit: 12 mesi.\n• Backup del database: conservati cifrati per 30 giorni. I backup sono istantanee: un dato cancellato può permanere nei backup fino a 30 giorni, trascorsi i quali viene eliminato con la rotazione automatica.\n• Email del caregiver invitato: fino all'accettazione dell'invito; se non accettato, l'invito e i dati correlati sono eliminati allo scadere (7 giorni).
• Segnalazioni di sicurezza: 12 mesi dalla ricezione, salvo necessità di gestione della segnalazione.
• Nuova email in attesa di verifica: fino alla conferma, alla sostituzione con una nuova richiesta o alla cancellazione dell'account.\n• Statistiche di utilizzo: conservate in forma aggregata e anonima sul server di analisi del Titolare; non sono associate a singoli utenti identificabili.\n• Report e file esportati: generati su richiesta nel browser; non sono conservati sui server oltre la sessione.`,
      },
      {
        title: '8. Diritti dell\u2019interessato',
        body: `In qualità di interessato, hai diritto di:\n\n• accedere ai tuoi dati (art. 15) e riceverne una copia in formato strutturato (portabilità, art. 20) — funzione Esporta i dati (JSON schema v2 con account, impostazioni, consensi, letture, eventi, dispositivi, condivisioni, sessioni, notifiche e audit; i report sono una vista derivata e i file CSV/PDF vengono generati su richiesta);\n• ottenere la rettifica dei dati inesatti (art. 16);\n• ottenere la cancellazione dei dati (art. 17) \u2014 funzione Elimina account;\n• limitare od opporti al trattamento (art. 18 e 21) \u2014 ad esempio disattivando le notifiche o revocando le condivisioni;\n• revocare in qualsiasi momento il consenso (art. 7);\n• proporre reclamo all'autorità di controllo (Garante per la protezione dei dati personali, www.garanteprivacy.it).\n\nLe richieste si inviano a ghibiri@gmail.com; il Titolare risponde entro un mese, prorogabile di due mesi in casi complessi.`,
      },
      {
        title: '9. Cookie e memorizzazione locale',
        body: `Glicemate utilizza esclusivamente cookie tecnici necessari al funzionamento del servizio (cookie di sessione httpOnly e token di protezione CSRF) e la memorizzazione locale delle preferenze (lingua, tema).\n\nNon sono utilizzati cookie di profilazione, di tracciamento o di terze parti per finalità pubblicitarie; per questo motivo non è mostrato alcun banner di consenso ai cookie. Le statistiche di utilizzo sono raccolte in forma anonima e aggregata, senza cookie di tracciamento e senza identificatori personali persistenti.`,
      },
      {
        title: '10. Sicurezza',
        body: `I dati sono protetti mediante misure tecniche e organizzative adeguate, tra cui: cifratura in transito (HTTPS/TLS); gestione delle sessioni sul server con conservazione del solo hash del token; password con algoritmo Argon2id; autenticazione a due fattori opzionale; cifratura AES-256-GCM delle credenziali del provider e dei testi liberi (note); conservazione come hash dei token monouso; backup cifrati con chiave custodita separatamente; controlli di accesso verificati lato server (incluso il ruolo owner/caregiver) e limitazione della frequenza delle richieste. L'utente può vedere e revocare le sessioni attive e consultare gli ultimi accessi caregiver.\n\nI valori numerici (glicemia, insulina, carboidrati) sono protetti dal controllo degli accessi e dalla sicurezza dell'infrastruttura e non sono cifrati a livello applicativo; la cifratura del volume del database è prevista a livello infrastrutturale.`,
      },
      {
        title: '11. Minori',
        body: `Il servizio è riservato a persone di età pari o superiore a 16 anni. Glicemate non raccoglie consapevolmente dati di minori di 16 anni; qualora ciò avvenisse, i dati saranno cancellati.`,
      },
      {
        title: '12. Modifiche all\u2019informativa',
        body: `Il Titolare può aggiornare la presente informativa per adeguarla a novità normative o tecniche. Le modifiche sostanziali saranno comunicate all'utente. La versione vigente è identificata dalla data di ultimo aggiornamento indicata in apertura. Quando cambia la versione dell'informativa, l'utente deve accettare la nuova versione per continuare a usare il Servizio.`,
      },
      {
        title: '13. Contatti',
        body: `Per qualsiasi domanda sulla presente informativa o sul trattamento dei dati: ghibiri@gmail.com.`,
      },
    ],
  },
  terms: {
    title: 'Termini e condizioni di servizio',
    updated: 'Ultimo aggiornamento: 8 dicembre 2026 (rev. 4)',
    sections: [
      {
        title: '1. Oggetto e accettazione',
        body: `I presenti Termini e condizioni d'uso (Termini) regolano l'utilizzo di Glicemate (il Servizio), web app per il monitoraggio personale della glicemia. L'utilizzo del Servizio implica l'accettazione dei presenti Termini e dell'Informativa privacy. Per registrarsi è necessario avere almeno 16 anni e accettare espressamente Termini, Informativa privacy e il consenso al trattamento dei dati relativi alla salute.`,
      },
      {
        title: '2. Descrizione del servizio',
        body: `Il Servizio consente di: importare le letture glicemiche dal provider configurato dall'utente (es. Gluroo/Nightscout); registrare insulina, carboidrati e note; tenere traccia di sensori e penne di insulina; ricevere avvisi push ed email quando la glicemia esce dalle fasce impostate, con storico degli invii e sospensione temporanea; generare report e statistiche informative (profilo medio, tempo nel target, variabilità, GMI stimata); gestire sessioni attive e profilo; condividere in sola lettura i propri dati con un caregiver. Il Servizio è gratuito. Per migliorare il Servizio il Titolare raccoglie statistiche di utilizzo in forma anonima e aggregata, senza cookie di tracciamento, come descritto nell'Informativa privacy.`,
      },
      {
        title: '3. Account e responsabilita\u2019 dell\u2019utente',
        body: `L'utente si impegna a fornire dati veri, a custodire le proprie credenziali e a non condividerle, ed è responsabile delle attività svolte tramite il proprio account. Le credenziali relative al provider glicemico sono conservate cifrate; ove possibile l'utente è invitato a utilizzare credenziali con privilegi minimi (sola lettura). Se usa Gluroo Global Connect, il token/API secret può avere permessi di lettura e scrittura sull'intero gruppo Gluroo: va trattato come una password, non condiviso e revocato ricreando la connessione in caso di esposizione. L'utente può cambiare la password e attivare la 2FA; il cambio password revoca le altre sessioni attive. Può inoltre modificare il nome visualizzato, richiedere il cambio email con verifica del nuovo indirizzo, vedere e revocare le sessioni attive e consultare gli ultimi accessi caregiver.`,
      },
      {
        title: '4. Natura del servizio e avvertenze mediche',
        body: `Glicemate non è un dispositivo medico, non fornisce diagnosi, consigli terapeutici o di dosaggio e non sostituisce in alcun modo gli allarmi del sensore, i dispositivi medici né il parere di un professionista sanitario. I dati e gli avvisi hanno finalità informative e di supporto. In caso di necessità cliniche l'utente deve fare riferimento al personale sanitario e ai dispositivi ufficiali. Le decisioni relative alla propria salute restano di esclusiva responsabilità dell'utente. Report, statistiche e profilo medio sono strumenti informativi, possono essere incompleti e non sostituiscono la valutazione clinica.`,
      },
      {
        title: '5. Non affiliazione',
        body: `Glicemate non è affiliata, associata o sponsorizzata da Gluroo, Nightscout, Abbott, FreeStyle, LibreLinkUp o da altri fornitori di servizi glicemici. I relativi nomi e marchi appartengono ai rispettivi titolari. Gluroo Global Connect è un'interfaccia sperimentale, senza garanzie di disponibilità o accuratezza.`,
      },
      {
        title: '6. Uso accettabile',
        body: `È vietato: usare il Servizio per finalità illecite; tentare di accedere ad account o dati di altri utenti; interferire con la sicurezza o il funzionamento del Servizio; effettuare accessi automatizzati non autorizzati. Il Titolare può sospendere o limitare l'accesso in caso di violazione.`,
      },
      {
        title: '7. Contenuti e dati dell\u2019utente',
        body: `I dati inseriti dall'utente (letture, eventi, note, dispositivi) restano di proprietà dell'utente. L'utente concede al Titolare il diritto di trattarli nella misura necessaria a erogare il Servizio e secondo l'Informativa privacy. L'utente può esportare (JSON schema v2, completo di impostazioni, consensi, letture, eventi, dispositivi, condivisioni, sessioni, notifiche e audit) o cancellare i propri dati in qualsiasi momento. L'esportazione CSV/PDF del report è generata su richiesta; l'utente è responsabile della conservazione e della condivisione del file esportato.`,
      },
      {
        title: '8. Condivisione con il caregiver',
        body: `L'utente può invitare un caregiver a visualizzare i propri dati in sola lettura. La condivisione è revocabile in qualsiasi momento ed è tutto-o-niente (non è possibile limitarne l'ambito). L'utente è responsabile dell'invito e dell'eventuale consenso del caregiver. Il caregiver accede tramite un account visualizzatore in sola lettura e non può inserire dati sanitari. È responsabile dell'uso dei dati visualizzati, può lasciare la condivisione e deve informare il proprietario se non desidera più accedere. Se decide di usare Glicemate per i propri dati, può passare a un account proprietario prestando il consenso sanitario richiesto.`,
      },
      {
        title: '9. Disponibilita\u2019 e modifiche del servizio',
        body: `Il Servizio è fornito così com'è e come disponibile. Il Titolare non garantisce l'assenza di interruzioni, errori o perdita di dati. Il Titolare può modificare, sospendere o cessare il Servizio (o singole funzioni), dandone, ove possibile, informazione agli utenti.`,
      },
      {
        title: '10. Limitazione di responsabilita\u2019',
        body: `Nei limiti consentiti dalla legge, il Titolare non è responsabile per danni indiretti o consequenziali derivanti dall'uso o dall'impossibilità di usare il Servizio, né per decisioni cliniche assunte dall'utente in base ai dati mostrati. Nulla nei presenti Termini limita i diritti inderogabili dell'utente consumatore previsti dalla legge.`,
      },
      {
        title: '11. Sospensione e cancellazione dell\u2019account',
        body: `L'utente può cancellare il proprio account in qualsiasi momento dalle Impostazioni; la cancellazione è definitiva e comporta l'eliminazione di tutti i dati collegati. Il Titolare può sospendere o chiudere l'account in caso di violazione dei Termini. In caso di inattività prolungata si applica la policy dell'Informativa privacy: sospensione di sincronizzazione e notifiche dopo 90 giorni, avvisi a 18 mesi e cancellazione dopo 24 mesi.`,
      },
      {
        title: '12. Modifiche ai Termini',
        body: `Il Titolare può modificare i presenti Termini. Le modifiche sostanziali saranno comunicate; l'uso del Servizio dopo l'entrata in vigore costituisce accettazione. La versione vigente è identificata dalla data di ultimo aggiornamento. Quando cambia la versione dei Termini, l'utente deve accettare la nuova versione per continuare a usare il Servizio.`,
      },
      {
        title: '13. Legge applicabile e foro competente',
        body: `I presenti Termini sono regolati dalla legge italiana. Per le controversie con utenti consumatori è competente il giudice del luogo di residenza o domicilio del consumatore; per gli altri utenti è competente il foro del Titolare.`,
      },
      {
        title: '14. Contatti',
        body: `Per informazioni sul Servizio o sui presenti Termini: ghibiri@gmail.com.`,
      },
    ],
  },
};

const en: LegalContent = {
  privacy: {
    title: 'Privacy Policy',
    updated: 'Last updated: 8 December 2026 (rev. 5)',
    sections: [
      {
        title: '1. Data controller',
        body: `The data controller is Gabriele Pili, a natural person, based in Italy.\n\nPrivacy and data-subject-rights contact: ghibiri@gmail.com.\n\nNo Data Protection Officer (DPO) has been appointed, as the conditions of Art. 37 GDPR are not met. Requests are handled directly by the controller at the address above.`,
      },
      {
        title: '2. Categories of data processed',
        body: `Glicemate processes the following categories of data:\n\n• Account data: email address, username, display name, language and time zone. The password is stored only as a cryptographic fingerprint (Argon2id hash). If you request an email change, the new address stays pending until verification.\n• Health-related data (special category, Art. 9 GDPR): glucose values in mg/dL imported from the user's provider; insulin doses; carbohydrates; free-text notes; data on sensors and insulin pens (devices) and their expiry dates.\n• Derived data and reports: statistics calculated in the browser (average, time in range, variability, estimated GMI, data coverage) and average profile; CSV/PDF files are generated on request and are not stored on the servers.\n• Provider connection data: the provider server address and the credentials supplied by the user, stored encrypted (AES-256-GCM).\n• Security and technical data: sessions (IP address, user agent, access times), last access and last caregiver access for retention, audit logs of sensitive operations and caregiver access, notification preferences, alert history (technical outcome only, no glucose values), optional two-factor authentication (2FA).\n• Notification data: device push subscriptions (endpoint and encryption keys).\n• Sharing data: the invited caregiver's email address and the invitation status.\n• Security reports: contact name and email, category, description, URL, reproduction steps, IP address and user agent, voluntarily submitted through /security/report. We do not ask for health data.\n• Usage data (statistics): aggregated and anonymous information about visits (pages viewed, referrer, device and browser type) collected without cookies and without personal identifiers through the self-hosted analytics software Umami, hosted on the controller's own infrastructure (analytics.ghibiri.it).\n\nNo advertising-profiling data is processed, nor any data unnecessary for the stated purposes.`,
      },
      {
        title: '3. Purposes and legal basis',
        body: `Data is processed for the following purposes, each with its legal basis:\n\n• Provision of the service (account creation and management, reading sync, insulin, carbs and notes log, device management, notifications): performance of a contract or pre-contractual measures \u2014 Art. 6(1)(b) GDPR.\n• Processing of health-related data: explicit consent of the data subject \u2014 Art. 9(2)(a) GDPR.\n• Service security, abuse prevention, audit logging and vulnerability report handling: legitimate interest of the controller \u2014 Art. 6(1)(f) GDPR. For reporter data submitted through the security form we also ask for specific consent (Art. 6(1)(a)).\n• Compliance with legal obligations and handling data-subject requests: legal obligation \u2014 Art. 6(1)(c) GDPR.\n• Collection of aggregated and anonymous usage statistics to improve the service: legitimate interest of the controller \u2014 Art. 6(1)(f) GDPR.\n\nThe service does not use data for marketing or profiling purposes.`,
      },
      {
        title: '4. Consent to health data and withdrawal',
        body: `Health-related data is processed only with explicit, specific and informed consent, given at registration through a dedicated checkbox separate from the other acceptances.\n\nConsent can be withdrawn at any time from the account Settings (Health data consent section). If consent is withdrawn, Glicemate stops collecting new health data: no further syncs from the glucose provider and no new doses, carbs or notes can be entered. Data already collected is kept unless the account is deleted, and withdrawal does not affect the lawfulness of processing carried out before the withdrawal. Viewer (caregiver) accounts do not give consent to health data for their own data: they access the data shared by the owner in read-only mode, based on the owner's consent and sharing. If a caregiver upgrades to an owner account, they give a new, separate explicit consent to the processing of their own health data.`,
      },
      {
        title: '5. Recipients and third parties',
        body: `Glicemate runs on its own infrastructure. Data may be disclosed to the following parties, to the extent necessary:\n\n• The glucose provider chosen by the user (e.g. Gluroo/Nightscout): a third-party service the user authorises Glicemate to access with their credentials. If the user uses FreeStyle Libre, Gluroo may read data from LibreLinkUp/Abbott: Abbott, LibreLinkUp and Gluroo are independent third parties, not affiliated with Glicemate; Glicemate never receives Abbott or LibreLinkUp credentials and only reads from the Gluroo Global Connect endpoint configured by the user. Glicemate is not affiliated with Gluroo and is not responsible for the data it holds or for its availability.\n• The email service provider (transactional emails: account confirmation, password reset, invitations, alerts): currently Brevo, with servers in the European Union, appointed as a processor under Art. 28 GDPR. Emails contain no health data.\n• The browser vendor's Web Push service (Google, Apple, Mozilla): used to deliver push notifications. Notification content is generic and contains no clinical values.\n• The network and security provider used to expose the site (e.g. Cloudflare): it may process technical connection data (IP address) as a processor.\n\nNo data is sold or transferred to third parties for marketing. Usage statistics are collected with Umami, a self-hosted analytics software on the controller's own infrastructure (analytics.ghibiri.it): it is not a third-party service and no data is disclosed to external parties. No advertising trackers or external fonts are used.`,
      },
      {
        title: '6. Transfers outside the EU',
        body: `The main infrastructure, the self-hosted analytics service and the email provider are located in the European Union.\n\nIf the user connects LibreLinkUp/Gluroo, Abbott and Gluroo may process data outside the EU under their own policies and safeguards; Glicemate does not control those providers and only receives the copy needed for synchronisation.\n\nWeb Push services are provided by the user's browser vendor infrastructure (e.g. Google, Apple): as such they may involve transfers of technical data outside the EU, based on the safeguards adopted by those providers (e.g. standard contractual clauses). The controller neither chooses nor controls those providers.`,
      },
      {
        title: '7. Retention',
        body: `Data is kept only for as long as necessary for the stated purposes:\n\n• Account data and health data: until the account is deleted. Deleting the account permanently removes all linked data (readings, events, devices, notifications, shares and consents).\n• Sessions: until expiry (maximum 30 days) or revocation.
• Verified inactive accounts: after 90 days without access we pause provider sync and notifications; at 18 months we send a first notice, about 30 days before 24 months a final notice, and at 24 months we delete the account and related data. Caregiver access to shared data counts as activity; the user can export data or sign in to reactivate the account.
• Alert history: 90 days, unless deleted earlier.\n• One-time tokens (email verification, password reset, invitations): until expiry (24 hours, 60 minutes, 7 days) or use.\n• Never-verified accounts: deleted 7 days after registration.\n• Audit logs: 12 months.\n• Database backups: kept encrypted for 30 days. Backups are snapshots: deleted data may remain in backups for up to 30 days, after which it is removed by automatic rotation.\n• Invited caregiver email: until the invitation is accepted; if not accepted, the invitation and related data are deleted on expiry (7 days).\n• Security reports: 12 months from receipt, unless needed to handle the report.
• Pending new email: until confirmation, replacement by a new request, or account deletion.\n• Usage statistics: kept in aggregated and anonymous form on the controller's analytics server; they are not linked to identifiable individual users.\n• Reports and exported files: generated on request in the browser; they are not stored on the servers beyond the session.`,
      },
      {
        title: '8. Your rights',
        body: `As a data subject, you have the right to:\n\n• access your data (Art. 15) and receive a copy in a structured format (portability, Art. 20) — Export data feature (JSON schema v2 with account, settings, consents, readings, events, devices, shares, sessions, notifications and audit; reports are a derived view and CSV/PDF files are generated on request);\n• obtain rectification of inaccurate data (Art. 16);\n• obtain erasure of your data (Art. 17) \u2014 Delete account feature;\n• restrict or object to processing (Art. 18 and 21) \u2014 e.g. by turning off notifications or revoking shares;\n• withdraw consent at any time (Art. 7);\n• lodge a complaint with the supervisory authority (Italian Data Protection Authority, www.garanteprivacy.it).\n\nRequests are sent to ghibiri@gmail.com; the controller replies within one month, extendable by two months in complex cases.`,
      },
      {
        title: '9. Cookies and local storage',
        body: `Glicemate uses only technical cookies necessary for the service (httpOnly session cookie and CSRF protection token) and local storage for preferences (language, theme).\n\nNo profiling, tracking or third-party advertising cookies are used; for this reason no cookie consent banner is shown. Usage statistics are collected in an anonymous, aggregated form, without tracking cookies or persistent personal identifiers.`,
      },
      {
        title: '10. Security',
        body: `Data is protected by appropriate technical and organisational measures, including: encryption in transit (HTTPS/TLS); server-side sessions storing only the token hash; Argon2id password hashing; optional two-factor authentication; AES-256-GCM encryption of provider credentials and free-text notes; one-time tokens stored as hashes; encrypted backups with a separately stored key; server-side access checks (including the owner/caregiver role) and request rate limiting. Users can view and revoke active sessions and review recent caregiver access.\n\nNumeric values (glucose, insulin, carbs) are protected by access control and infrastructure security and are not encrypted at the application level; database volume encryption is provided at the infrastructure level.`,
      },
      {
        title: '11. Minors',
        body: `The service is intended for people aged 16 or older. Glicemate does not knowingly collect data of children under 16; should this occur, the data will be deleted.`,
      },
      {
        title: '12. Changes to this policy',
        body: `The controller may update this policy to reflect legal or technical changes. Material changes will be communicated to users. The current version is identified by the last-updated date shown at the top. When the policy version changes, the user must accept the new version to keep using the Service.`,
      },
      {
        title: '13. Contacts',
        body: `For any question about this policy or the processing of data: ghibiri@gmail.com.`,
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    updated: 'Last updated: 8 December 2026 (rev. 4)',
    sections: [
      {
        title: '1. Subject and acceptance',
        body: `These Terms of Service govern the use of Glicemate (the Service), a web app for personal blood glucose monitoring. Using the Service implies acceptance of these Terms and of the Privacy Policy. To register you must be at least 16 years old and expressly accept the Terms, the Privacy Policy and the consent to the processing of health-related data.`,
      },
      {
        title: '2. Service description',
        body: `The Service lets you: import glucose readings from your configured provider (e.g. Gluroo/Nightscout); record insulin, carbs and notes; keep track of sensors and insulin pens; receive push and email alerts when glucose leaves your configured ranges, with delivery history and temporary pause; generate informational reports and statistics (average profile, time in range, variability, estimated GMI); manage active sessions and profile; share your data read-only with a caregiver. The Service is free of charge. To improve the Service, the controller collects aggregated and anonymous usage statistics, without tracking cookies, as described in the Privacy Policy.`,
      },
      {
        title: '3. Account and user responsibilities',
        body: `You agree to provide accurate information, to keep your credentials safe and not to share them, and you are responsible for activity carried out through your account. Provider credentials are stored encrypted; where possible you are encouraged to use minimum-privilege (read-only) credentials. If you use Gluroo Global Connect, the token/API secret may have read and write permission on the entire Gluroo group: treat it as a password, do not share it, and revoke it by recreating the connection if exposed. You can change your password and enable 2FA; changing the password revokes your other active sessions. You can also edit your display name, request an email change with verification of the new address, view and revoke active sessions, and review recent caregiver access.`,
      },
      {
        title: '4. Nature of the service and medical warnings',
        body: `Glicemate is not a medical device, does not provide diagnosis, therapeutic or dosing advice, and does not replace in any way your sensor alarms, medical devices or the advice of a healthcare professional. Data and alerts are for information and support only. For clinical needs you must rely on healthcare professionals and official devices. Decisions about your health remain entirely your responsibility. Reports, statistics and the average profile are informational, may be incomplete and do not replace clinical evaluation.`,
      },
      {
        title: '5. Non-affiliation',
        body: `Glicemate is not affiliated with, associated with or sponsored by Gluroo, Nightscout, Abbott, FreeStyle, LibreLinkUp or other glucose service providers. Their names and trademarks belong to their respective owners. Gluroo Global Connect is an experimental interface with no guarantee of availability or accuracy.`,
      },
      {
        title: '6. Acceptable use',
        body: `You must not: use the Service for unlawful purposes; attempt to access other users' accounts or data; interfere with the security or operation of the Service; perform unauthorised automated access. The controller may suspend or restrict access in case of breach.`,
      },
      {
        title: '7. User content and data',
        body: `Data you enter (readings, events, notes, devices) remains your property. You grant the controller the right to process it to the extent necessary to provide the Service and in accordance with the Privacy Policy. You can export (JSON schema v2, complete with settings, consents, readings, events, devices, shares, sessions, notifications and audit) or delete your data at any time. The CSV/PDF report export is generated on request; you are responsible for keeping and sharing the exported file.`,
      },
      {
        title: '8. Sharing with a caregiver',
        body: `You can invite a caregiver to view your data read-only. Sharing can be revoked at any time and is all-or-nothing (its scope cannot be limited). You are responsible for the invitation and for any consent of the caregiver. The caregiver accesses the data through a read-only viewer account and cannot enter health data. The caregiver is responsible for the use of the viewed data, can leave the share and must inform the owner if they no longer wish to access it. If they decide to use Glicemate for their own data, they can upgrade to an owner account and give the required health consent.`,
      },
      {
        title: '9. Availability and changes to the service',
        body: `The Service is provided "as is" and "as available". The controller does not guarantee absence of interruptions, errors or data loss. The controller may modify, suspend or discontinue the Service (or individual features), giving users notice where possible.`,
      },
      {
        title: '10. Limitation of liability',
        body: `To the extent permitted by law, the controller is not liable for indirect or consequential damages arising from the use of, or inability to use, the Service, nor for clinical decisions made by the user based on the data shown. Nothing in these Terms limits the non-waivable rights of consumers under the law.`,
      },
      {
        title: '11. Suspension and account deletion',
        body: `You may delete your account at any time from Settings; deletion is permanent and removes all linked data. The controller may suspend or close the account in case of breach of the Terms. Prolonged inactivity is governed by the Privacy Policy: sync and notifications are paused after 90 days, notices are sent at 18 months, and the account is deleted after 24 months.`,
      },
      {
        title: '12. Changes to the Terms',
        body: `The controller may amend these Terms. Material changes will be communicated; continued use of the Service after they take effect constitutes acceptance. The current version is identified by the last-updated date. When the Terms version changes, the user must accept the new version to keep using the Service.`,
      },
      {
        title: '13. Governing law and jurisdiction',
        body: `These Terms are governed by Italian law. For disputes with consumers, the competent court is that of the consumer's place of residence or domicile; for other users, the competent court is that of the controller.`,
      },
      {
        title: '14. Contacts',
        body: `For information about the Service or these Terms: ghibiri@gmail.com.`,
      },
    ],
  },
};

export const legalContent: Record<SupportedLegalLocale, LegalContent> = { it, en };
