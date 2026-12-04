/**
 * Testi legali pubblici (Informativa privacy e Termini di servizio) in italiano
 * e inglese.
 *
 * Stanno qui e non nei file i18n perche' sono documenti lunghi con caratteri
 * (es. "@" negli indirizzi email) che la sintassi dei messaggi vue-i18n
 * interpreterebbe in modo speciale. La reattivita' alla lingua e' gestita dalle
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
    updated: 'Ultimo aggiornamento: 3 dicembre 2026',
    sections: [
      {
        title: '1. Titolare del trattamento',
        body: `Il Titolare del trattamento dei dati personali e' Gabriele Pili, persona fisica, con sede in Italia.\n\nContatto per la privacy e per l'esercizio dei diritti: ghibiri@gmail.com.\n\nNon e' stato designato un Responsabile della protezione dei dati (DPO), non ricorrendone i presupposti previsti dall'art. 37 GDPR. Le richieste sono gestite direttamente dal Titolare all'indirizzo indicato.`,
      },
      {
        title: '2. Categorie di dati trattati',
        body: `Glicemate tratta le seguenti categorie di dati:\n\n• Dati di account: indirizzo email, nome utente, nome visualizzato, lingua e fuso orario. La password e' conservata esclusivamente come impronta crittografica (hash Argon2id).\n• Dati relativi alla salute (categoria particolare, art. 9 GDPR): valori glicemici in mg/dL importati dal provider dell'utente; dosi di insulina; carboidrati; note testuali; dati su sensori e penne di insulina (dispositivi) e relative scadenze.\n• Dati di connessione al provider glicemico: indirizzo del server e credenziali fornite dall'utente, conservate cifrate (AES-256-GCM).\n• Dati di sicurezza e tecnici: sessioni (indirizzo IP, user agent, date di accesso), log di audit delle operazioni sensibili, preferenze di notifica, eventuale secondo fattore di autenticazione (2FA).\n• Dati per le notifiche: sottoscrizioni push del dispositivo (endpoint e chiavi di cifratura).\n• Dati di condivisione: indirizzo email del caregiver invitato e stato dell'invito.\n• Dati di utilizzo (statistiche): informazioni aggregate e anonime sulle visite (pagine viste, provenienza, tipo di dispositivo e browser) raccolte senza cookie e senza identificatori personali tramite il software di analisi self-hosted Umami, ospitato su infrastruttura del Titolare (analytics.ghibiri.it).\n\nNon sono trattati dati di profilazione pubblicitaria ne' dati non necessari alle finalita' indicate.`,
      },
      {
        title: '3. Finalita\u2019 e base giuridica',
        body: `I dati sono trattati per le seguenti finalita', ciascuna con la relativa base giuridica:\n\n• Erogazione del servizio (creazione e gestione dell'account, sincronizzazione delle letture, registro di insulina, carboidrati e note, gestione dei dispositivi, notifiche): esecuzione del contratto o misure precontrattuali \u2014 art. 6, par. 1, lett. b) GDPR.\n• Trattamento dei dati relativi alla salute: consenso esplicito dell'interessato \u2014 art. 9, par. 2, lett. a) GDPR.\n• Sicurezza del servizio, prevenzione di abusi e tenuta dei log di audit: legittimo interesse del Titolare \u2014 art. 6, par. 1, lett. f) GDPR.\n• Adempimento di obblighi di legge e gestione delle richieste dell'interessato: obbligo legale \u2014 art. 6, par. 1, lett. c) GDPR.\n• Raccolta di statistiche di utilizzo in forma aggregata e anonima, per migliorare il servizio: legittimo interesse del Titolare \u2014 art. 6, par. 1, lett. f) GDPR.\n\nIl servizio non utilizza i dati per finalita' di marketing o di profilazione.`,
      },
      {
        title: '4. Consenso ai dati relativi alla salute e revoca',
        body: `I dati relativi alla salute sono trattati solo previo consenso esplicito, specifico e informato, prestato in fase di registrazione tramite un'apposita casella separata dalle altre accettazioni.\n\nIl consenso e' revocabile in qualsiasi momento dalle Impostazioni dell'account (sezione Consenso ai dati sanitari). In caso di revoca, Glicemate cessa di raccogliere nuovi dati sanitari: non sono piu' possibili nuove sincronizzazioni dal provider glicemico ne' l'inserimento di nuove dosi, carboidrati o note. I dati gia' raccolti restano conservati, salvo cancellazione dell'account, e la revoca non pregiudica la liceita' del trattamento effettuato prima della revoca stessa.`,
      },
      {
        title: '5. Destinatari e terze parti',
        body: `Glicemate opera su infrastruttura propria. I dati possono essere comunicati ai seguenti soggetti, nella misura necessaria:\n\n• Provider glicemico scelto dall'utente (es. Gluroo/Nightscout): e' un servizio di terze parti a cui l'utente autorizza l'accesso tramite le proprie credenziali. Glicemate non e' affiliata a Gluroo e non e' responsabile dei dati in esso contenuti ne' della sua disponibilita'.\n• Fornitore del servizio di posta elettronica (email transazionali: conferma account, reimpostazione password, inviti, avvisi): attualmente Brevo, con server nell'Unione Europea, nominato responsabile del trattamento ex art. 28 GDPR. Le email non contengono dati sanitari.\n• Servizio di Web Push del produttore del browser (Google, Apple, Mozilla): utilizzato per recapitare le notifiche push. Il contenuto delle notifiche e' generico e non include valori clinici.\n• Fornitore di rete e sicurezza per l'esposizione del sito (es. Cloudflare): puo' trattare dati tecnici di connessione (indirizzo IP) come responsabile del trattamento.\n\nNon avviene alcuna cessione dei dati a terzi per finalita' di marketing. Le statistiche di utilizzo sono raccolte con Umami, software di analisi self-hosted sull'infrastruttura del Titolare (analytics.ghibiri.it): non si tratta di un servizio di terze parti e i dati non vengono comunicati a soggetti esterni. Non sono impiegati tracker pubblicitari ne' font esterni.`,
      },
      {
        title: '6. Trasferimenti verso Paesi terzi',
        body: `L'infrastruttura principale, il servizio di statistica self-hosted e il fornitore di posta elettronica risiedono nell'Unione Europea.\n\nI servizi di Web Push sono erogati dall'infrastruttura del produttore del browser dell'utente (es. Google, Apple): in quanto tali possono comportare trasferimenti di dati tecnici verso Paesi extra-UE, sulla base delle garanzie adottate da tali fornitori (es. clausole contrattuali standard). Il Titolare non sceglie ne' controlla tali fornitori.`,
      },
      {
        title: '7. Periodo di conservazione',
        body: `I dati sono conservati per il tempo strettamente necessario alle finalita' indicate:\n\n• Dati di account e dati sanitari: fino alla cancellazione dell'account. La cancellazione dell'account comporta l'eliminazione definitiva di tutti i dati collegati (letture, eventi, dispositivi, notifiche, condivisioni e consensi).\n• Sessioni: fino a scadenza (massimo 30 giorni) o revoca.\n• Token monouso (verifica email, reimpostazione password, inviti): fino a scadenza (24 ore, 60 minuti, 7 giorni) o al consumo.\n• Account mai verificati: eliminati trascorsi 7 giorni dalla registrazione.\n• Log di audit: 12 mesi.\n• Backup del database: conservati cifrati per 30 giorni. I backup sono istantanee: un dato cancellato puo' permanere nei backup fino a 30 giorni, trascorsi i quali viene eliminato con la rotazione automatica.\n• Email del caregiver invitato: fino all'accettazione dell'invito; se non accettato, l'invito e i dati correlati sono eliminati allo scadere (7 giorni).\n• Statistiche di utilizzo: conservate in forma aggregata e anonima sul server di analisi del Titolare; non sono associate a singoli utenti identificabili.`,
      },
      {
        title: '8. Diritti dell\u2019interessato',
        body: `In qualita' di interessato, hai diritto di:\n\n• accedere ai tuoi dati (art. 15) e riceverne una copia in formato strutturato (portabilita', art. 20) \u2014 funzione Esporta i dati;\n• ottenere la rettifica dei dati inesatti (art. 16);\n• ottenere la cancellazione dei dati (art. 17) \u2014 funzione Elimina account;\n• limitare od opporti al trattamento (art. 18 e 21) \u2014 ad esempio disattivando le notifiche o revocando le condivisioni;\n• revocare in qualsiasi momento il consenso (art. 7);\n• proporre reclamo all'autorita' di controllo (Garante per la protezione dei dati personali, www.garanteprivacy.it).\n\nLe richieste si inviano a ghibiri@gmail.com; il Titolare risponde entro un mese, prorogabile di due mesi in casi complessi.`,
      },
      {
        title: '9. Cookie e memorizzazione locale',
        body: `Glicemate utilizza esclusivamente cookie tecnici necessari al funzionamento del servizio (cookie di sessione httpOnly e token di protezione CSRF) e la memorizzazione locale delle preferenze (lingua, tema).\n\nNon sono utilizzati cookie di profilazione, di tracciamento o di terze parti per finalita' pubblicitarie; per questo motivo non e' mostrato alcun banner di consenso ai cookie. Le statistiche di utilizzo sono raccolte in forma anonima e aggregata, senza cookie di tracciamento e senza identificatori personali persistenti.`,
      },
      {
        title: '10. Sicurezza',
        body: `I dati sono protetti mediante misure tecniche e organizzative adeguate, tra cui: cifratura in transito (HTTPS/TLS); gestione delle sessioni sul server con conservazione del solo hash del token; password con algoritmo Argon2id; autenticazione a due fattori opzionale; cifratura AES-256-GCM delle credenziali del provider e dei testi liberi (note); conservazione come hash dei token monouso; backup cifrati con chiave custodita separatamente; controlli di accesso verificati lato server e limitazione della frequenza delle richieste.\n\nI valori numerici (glicemia, insulina, carboidrati) sono protetti dal controllo degli accessi e dalla sicurezza dell'infrastruttura e non sono cifrati a livello applicativo; la cifratura del volume del database e' prevista a livello infrastrutturale.`,
      },
      {
        title: '11. Minori',
        body: `Il servizio e' riservato a persone di eta' pari o superiore a 16 anni. Glicemate non raccoglie consapevolmente dati di minori di 16 anni; qualora cio' avvenisse, i dati saranno cancellati.`,
      },
      {
        title: '12. Modifiche all\u2019informativa',
        body: `Il Titolare puo' aggiornare la presente informativa per adeguarla a novita' normative o tecniche. Le modifiche sostanziali saranno comunicate all'utente. La versione vigente e' identificata dalla data di ultimo aggiornamento indicata in apertura.`,
      },
      {
        title: '13. Contatti',
        body: `Per qualsiasi domanda sulla presente informativa o sul trattamento dei dati: ghibiri@gmail.com.`,
      },
    ],
  },
  terms: {
    title: 'Termini e condizioni di servizio',
    updated: 'Ultimo aggiornamento: 3 dicembre 2026',
    sections: [
      {
        title: '1. Oggetto e accettazione',
        body: `I presenti Termini e condizioni d'uso (Termini) regolano l'utilizzo di Glicemate (il Servizio), web app per il monitoraggio personale della glicemia. L'utilizzo del Servizio implica l'accettazione dei presenti Termini e dell'Informativa privacy. Per registrarsi e' necessario avere almeno 16 anni e accettare espressamente Termini, Informativa privacy e il consenso al trattamento dei dati relativi alla salute.`,
      },
      {
        title: '2. Descrizione del servizio',
        body: `Il Servizio consente di: importare le letture glicemiche dal provider configurato dall'utente (es. Gluroo/Nightscout); registrare insulina, carboidrati e note; tenere traccia di sensori e penne di insulina; ricevere avvisi push ed email quando la glicemia esce dalle fasce impostate; condividere in sola lettura i propri dati con un caregiver. Il Servizio e' gratuito. Per migliorare il Servizio il Titolare raccoglie statistiche di utilizzo in forma anonima e aggregata, senza cookie di tracciamento, come descritto nell'Informativa privacy.`,
      },
      {
        title: '3. Account e responsabilita\u2019 dell\u2019utente',
        body: `L'utente si impegna a fornire dati veri, a custodire le proprie credenziali e a non condividerle, ed e' responsabile delle attivita' svolte tramite il proprio account. Le credenziali relative al provider glicemico sono conservate cifrate; ove possibile l'utente e' invitato a utilizzare credenziali con privilegi minimi (sola lettura).`,
      },
      {
        title: '4. Natura del servizio e avvertenze mediche',
        body: `Glicemate non e' un dispositivo medico, non fornisce diagnosi, consigli terapeutici o di dosaggio e non sostituisce in alcun modo gli allarmi del sensore, i dispositivi medici ne' il parere di un professionista sanitario. I dati e gli avvisi hanno finalita' informative e di supporto. In caso di necessita' cliniche l'utente deve fare riferimento al personale sanitario e ai dispositivi ufficiali. Le decisioni relative alla propria salute restano di esclusiva responsabilita' dell'utente.`,
      },
      {
        title: '5. Non affiliazione',
        body: `Glicemate non e' affiliata, associata o sponsorizzata da Gluroo, Nightscout o da altri fornitori di servizi glicemici. I relativi nomi e marchi appartengono ai rispettivi titolari.`,
      },
      {
        title: '6. Uso accettabile',
        body: `E' vietato: usare il Servizio per finalita' illecite; tentare di accedere ad account o dati di altri utenti; interferire con la sicurezza o il funzionamento del Servizio; effettuare accessi automatizzati non autorizzati. Il Titolare puo' sospendere o limitare l'accesso in caso di violazione.`,
      },
      {
        title: '7. Contenuti e dati dell\u2019utente',
        body: `I dati inseriti dall'utente (letture, eventi, note, dispositivi) restano di proprieta' dell'utente. L'utente concede al Titolare il diritto di trattarli nella misura necessaria a erogare il Servizio e secondo l'Informativa privacy. L'utente puo' esportare (JSON) o cancellare i propri dati in qualsiasi momento.`,
      },
      {
        title: '8. Condivisione con il caregiver',
        body: `L'utente puo' invitare un caregiver a visualizzare i propri dati in sola lettura. La condivisione e' revocabile in qualsiasi momento ed e' tutto-o-niente (non e' possibile limitarne l'ambito). L'utente e' responsabile dell'invito e dell'eventuale consenso del caregiver.`,
      },
      {
        title: '9. Disponibilita\u2019 e modifiche del servizio',
        body: `Il Servizio e' fornito cosi' com'e' e come disponibile. Il Titolare non garantisce l'assenza di interruzioni, errori o perdita di dati. Il Titolare puo' modificare, sospendere o cessare il Servizio (o singole funzioni), dandone, ove possibile, informazione agli utenti.`,
      },
      {
        title: '10. Limitazione di responsabilita\u2019',
        body: `Nei limiti consentiti dalla legge, il Titolare non e' responsabile per danni indiretti o consequenziali derivanti dall'uso o dall'impossibilita' di usare il Servizio, ne' per decisioni cliniche assunte dall'utente in base ai dati mostrati. Nulla nei presenti Termini limita i diritti inderogabili dell'utente consumatore previsti dalla legge.`,
      },
      {
        title: '11. Sospensione e cancellazione dell\u2019account',
        body: `L'utente puo' cancellare il proprio account in qualsiasi momento dalle Impostazioni; la cancellazione e' definitiva e comporta l'eliminazione di tutti i dati collegati. Il Titolare puo' sospendere o chiudere l'account in caso di violazione dei Termini.`,
      },
      {
        title: '12. Modifiche ai Termini',
        body: `Il Titolare puo' modificare i presenti Termini. Le modifiche sostanziali saranno comunicate; l'uso del Servizio dopo l'entrata in vigore costituisce accettazione. La versione vigente e' identificata dalla data di ultimo aggiornamento.`,
      },
      {
        title: '13. Legge applicabile e foro competente',
        body: `I presenti Termini sono regolati dalla legge italiana. Per le controversie con utenti consumatori e' competente il giudice del luogo di residenza o domicilio del consumatore; per gli altri utenti e' competente il foro del Titolare.`,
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
    updated: 'Last updated: 3 December 2026',
    sections: [
      {
        title: '1. Data controller',
        body: `The data controller is Gabriele Pili, a natural person, based in Italy.\n\nPrivacy and data-subject-rights contact: ghibiri@gmail.com.\n\nNo Data Protection Officer (DPO) has been appointed, as the conditions of Art. 37 GDPR are not met. Requests are handled directly by the controller at the address above.`,
      },
      {
        title: '2. Categories of data processed',
        body: `Glicemate processes the following categories of data:\n\n• Account data: email address, username, display name, language and time zone. The password is stored only as a cryptographic fingerprint (Argon2id hash).\n• Health-related data (special category, Art. 9 GDPR): glucose values in mg/dL imported from the user's provider; insulin doses; carbohydrates; free-text notes; data on sensors and insulin pens (devices) and their expiry dates.\n• Provider connection data: the provider server address and the credentials supplied by the user, stored encrypted (AES-256-GCM).\n• Security and technical data: sessions (IP address, user agent, access times), audit logs of sensitive operations, notification preferences, optional two-factor authentication (2FA).\n• Notification data: device push subscriptions (endpoint and encryption keys).\n• Sharing data: the invited caregiver's email address and the invitation status.\n• Usage data (statistics): aggregated and anonymous information about visits (pages viewed, referrer, device and browser type) collected without cookies and without personal identifiers through the self-hosted analytics software Umami, hosted on the controller's own infrastructure (analytics.ghibiri.it).\n\nNo advertising-profiling data is processed, nor any data unnecessary for the stated purposes.`,
      },
      {
        title: '3. Purposes and legal basis',
        body: `Data is processed for the following purposes, each with its legal basis:\n\n• Provision of the service (account creation and management, reading sync, insulin, carbs and notes log, device management, notifications): performance of a contract or pre-contractual measures \u2014 Art. 6(1)(b) GDPR.\n• Processing of health-related data: explicit consent of the data subject \u2014 Art. 9(2)(a) GDPR.\n• Service security, abuse prevention and audit logging: legitimate interest of the controller \u2014 Art. 6(1)(f) GDPR.\n• Compliance with legal obligations and handling data-subject requests: legal obligation \u2014 Art. 6(1)(c) GDPR.\n• Collection of aggregated and anonymous usage statistics to improve the service: legitimate interest of the controller \u2014 Art. 6(1)(f) GDPR.\n\nThe service does not use data for marketing or profiling purposes.`,
      },
      {
        title: '4. Consent to health data and withdrawal',
        body: `Health-related data is processed only with explicit, specific and informed consent, given at registration through a dedicated checkbox separate from the other acceptances.\n\nConsent can be withdrawn at any time from the account Settings (Health data consent section). If consent is withdrawn, Glicemate stops collecting new health data: no further syncs from the glucose provider and no new doses, carbs or notes can be entered. Data already collected is kept unless the account is deleted, and withdrawal does not affect the lawfulness of processing carried out before the withdrawal.`,
      },
      {
        title: '5. Recipients and third parties',
        body: `Glicemate runs on its own infrastructure. Data may be disclosed to the following parties, to the extent necessary:\n\n• The glucose provider chosen by the user (e.g. Gluroo/Nightscout): a third-party service the user authorises Glicemate to access with their credentials. Glicemate is not affiliated with Gluroo and is not responsible for the data it holds or for its availability.\n• The email service provider (transactional emails: account confirmation, password reset, invitations, alerts): currently Brevo, with servers in the European Union, appointed as a processor under Art. 28 GDPR. Emails contain no health data.\n• The browser vendor's Web Push service (Google, Apple, Mozilla): used to deliver push notifications. Notification content is generic and contains no clinical values.\n• The network and security provider used to expose the site (e.g. Cloudflare): it may process technical connection data (IP address) as a processor.\n\nNo data is sold or transferred to third parties for marketing. Usage statistics are collected with Umami, a self-hosted analytics software on the controller's own infrastructure (analytics.ghibiri.it): it is not a third-party service and no data is disclosed to external parties. No advertising trackers or external fonts are used.`,
      },
      {
        title: '6. Transfers outside the EU',
        body: `The main infrastructure, the self-hosted analytics service and the email provider are located in the European Union.\n\nWeb Push services are provided by the user's browser vendor infrastructure (e.g. Google, Apple): as such they may involve transfers of technical data outside the EU, based on the safeguards adopted by those providers (e.g. standard contractual clauses). The controller neither chooses nor controls those providers.`,
      },
      {
        title: '7. Retention',
        body: `Data is kept only for as long as necessary for the stated purposes:\n\n• Account data and health data: until the account is deleted. Deleting the account permanently removes all linked data (readings, events, devices, notifications, shares and consents).\n• Sessions: until expiry (maximum 30 days) or revocation.\n• One-time tokens (email verification, password reset, invitations): until expiry (24 hours, 60 minutes, 7 days) or use.\n• Never-verified accounts: deleted 7 days after registration.\n• Audit logs: 12 months.\n• Database backups: kept encrypted for 30 days. Backups are snapshots: deleted data may remain in backups for up to 30 days, after which it is removed by automatic rotation.\n• Invited caregiver email: until the invitation is accepted; if not accepted, the invitation and related data are deleted on expiry (7 days).\n• Usage statistics: kept in aggregated and anonymous form on the controller's analytics server; they are not linked to identifiable individual users.`,
      },
      {
        title: '8. Your rights',
        body: `As a data subject, you have the right to:\n\n• access your data (Art. 15) and receive a copy in a structured format (portability, Art. 20) \u2014 Export data feature;\n• obtain rectification of inaccurate data (Art. 16);\n• obtain erasure of your data (Art. 17) \u2014 Delete account feature;\n• restrict or object to processing (Art. 18 and 21) \u2014 e.g. by turning off notifications or revoking shares;\n• withdraw consent at any time (Art. 7);\n• lodge a complaint with the supervisory authority (Italian Data Protection Authority, www.garanteprivacy.it).\n\nRequests are sent to ghibiri@gmail.com; the controller replies within one month, extendable by two months in complex cases.`,
      },
      {
        title: '9. Cookies and local storage',
        body: `Glicemate uses only technical cookies necessary for the service (httpOnly session cookie and CSRF protection token) and local storage for preferences (language, theme).\n\nNo profiling, tracking or third-party advertising cookies are used; for this reason no cookie consent banner is shown. Usage statistics are collected in an anonymous, aggregated form, without tracking cookies or persistent personal identifiers.`,
      },
      {
        title: '10. Security',
        body: `Data is protected by appropriate technical and organisational measures, including: encryption in transit (HTTPS/TLS); server-side sessions storing only the token hash; Argon2id password hashing; optional two-factor authentication; AES-256-GCM encryption of provider credentials and free-text notes; one-time tokens stored as hashes; encrypted backups with a separately stored key; server-side access checks and request rate limiting.\n\nNumeric values (glucose, insulin, carbs) are protected by access control and infrastructure security and are not encrypted at the application level; database volume encryption is provided at the infrastructure level.`,
      },
      {
        title: '11. Minors',
        body: `The service is intended for people aged 16 or older. Glicemate does not knowingly collect data of children under 16; should this occur, the data will be deleted.`,
      },
      {
        title: '12. Changes to this policy',
        body: `The controller may update this policy to reflect legal or technical changes. Material changes will be communicated to users. The current version is identified by the last-updated date shown at the top.`,
      },
      {
        title: '13. Contacts',
        body: `For any question about this policy or the processing of data: ghibiri@gmail.com.`,
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    updated: 'Last updated: 3 December 2026',
    sections: [
      {
        title: '1. Subject and acceptance',
        body: `These Terms of Service govern the use of Glicemate (the Service), a web app for personal blood glucose monitoring. Using the Service implies acceptance of these Terms and of the Privacy Policy. To register you must be at least 16 years old and expressly accept the Terms, the Privacy Policy and the consent to the processing of health-related data.`,
      },
      {
        title: '2. Service description',
        body: `The Service lets you: import glucose readings from your configured provider (e.g. Gluroo/Nightscout); record insulin, carbs and notes; keep track of sensors and insulin pens; receive push and email alerts when glucose leaves your configured ranges; share your data read-only with a caregiver. The Service is free of charge. To improve the Service, the controller collects aggregated and anonymous usage statistics, without tracking cookies, as described in the Privacy Policy.`,
      },
      {
        title: '3. Account and user responsibilities',
        body: `You agree to provide accurate information, to keep your credentials safe and not to share them, and you are responsible for activity carried out through your account. Provider credentials are stored encrypted; where possible you are encouraged to use minimum-privilege (read-only) credentials.`,
      },
      {
        title: '4. Nature of the service and medical warnings',
        body: `Glicemate is not a medical device, does not provide diagnosis, therapeutic or dosing advice, and does not replace in any way your sensor alarms, medical devices or the advice of a healthcare professional. Data and alerts are for information and support only. For clinical needs you must rely on healthcare professionals and official devices. Decisions about your health remain entirely your responsibility.`,
      },
      {
        title: '5. Non-affiliation',
        body: `Glicemate is not affiliated with, associated with or sponsored by Gluroo, Nightscout or other glucose service providers. Their names and trademarks belong to their respective owners.`,
      },
      {
        title: '6. Acceptable use',
        body: `You must not: use the Service for unlawful purposes; attempt to access other users' accounts or data; interfere with the security or operation of the Service; perform unauthorised automated access. The controller may suspend or restrict access in case of breach.`,
      },
      {
        title: '7. User content and data',
        body: `Data you enter (readings, events, notes, devices) remains your property. You grant the controller the right to process it to the extent necessary to provide the Service and in accordance with the Privacy Policy. You can export (JSON) or delete your data at any time.`,
      },
      {
        title: '8. Sharing with a caregiver',
        body: `You can invite a caregiver to view your data read-only. Sharing can be revoked at any time and is all-or-nothing (its scope cannot be limited). You are responsible for the invitation and for any consent of the caregiver.`,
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
        body: `You may delete your account at any time from Settings; deletion is permanent and removes all linked data. The controller may suspend or close the account in case of breach of the Terms.`,
      },
      {
        title: '12. Changes to the Terms',
        body: `The controller may amend these Terms. Material changes will be communicated; continued use of the Service after they take effect constitutes acceptance. The current version is identified by the last-updated date.`,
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
