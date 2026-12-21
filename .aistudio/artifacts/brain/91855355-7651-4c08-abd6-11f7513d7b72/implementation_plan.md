# مرافقي With Me — Plan d'architecture et modèle de données

Application web mobile en arabe (sens RTL) couplée à une montre connectée ESP32 interactive pour les premiers secours psychologiques et l'auto-assistance lors des crises de panique et d'anxiété aiguë, développée dans le cadre d'un projet de Master 2 en psychologie clinique (jamais un dispositif médical de diagnostic).

---

## Décisions validées et cadre d'exécution

> [!IMPORTANT]
> Les trois choix ci-dessous ont été confirmés lors de notre échange initial et guident l'ensemble de l'architecture.

- **Format des livrables** : Application web mobile interactive + simulateur de montre connectée ESP32 synchronisé en temps réel (sans génération de dépôts Flutter/Arduino séparés).
- **Rythme de développement** : Développement progressif par étapes — **Étape 1** centrée sur le socle commun, la montre interactive et les 3 écrans prioritaires (**Écran principal**, **Respiration 4-2-6** et **Urgence**), puis les écrans restants (**Alerte montre**, **Ancrage 5-4-3-2-1**, **Compagnon IA 7 phases**, **Journal**, **Rapport psychologue**, **Onboarding** et **À propos / Éthique**) dans les étapes suivantes.
- **Intelligence artificielle et persistance** : Proxy serveur Express vers Gemini (`gemini-4-hydrogen` via l'API Interactions avec `store: false` pour ne rien retenir côté serveur), filet de sécurité regex local exécuté **avant** tout appel IA, moteur de protocole hors ligne complet en 7 phases en cas de coupure réseau, et stockage local chiffrable dans le navigateur (conformité Loi algérienne 18-07).

> [!NOTE]
> **Rappel clinique et éthique** : Le modèle de détection physiologique embarqué (fenêtres glissantes de 60 s / pas de 15 s) est simulé pour la démonstration ; cette limite ainsi que la mention « مرافقي لا يعوّض الأخصائي النفسي » resteront clairement visibles dans l'application.

---

## 1. Vue d'ensemble et concept clinique

- **Objectif fonctionnel** : Offrir un accompagnement immédiat, apaisant et structuré avant, pendant et après une crise de panique, en combinant surveillance physiologique simulée au poignet (pouls, conductance électrodermale GSR, température cutanée, accéléromètre pour filtrer l'effort physique) et outils de régulation validés en psychologie clinique (respiration 4-2-6, ancrage 5-4-3-2-1, dialogue de premiers secours psychologiques en 7 phases, accès instantané aux secours algériens).
- **Public cible** : Personnes sujettes aux crises de panique ou d'anxiété aiguë (usage quotidien discret via la montre et le téléphone) et psychologues cliniciens recevant un bilan structuré de suivi.
- **Valeur clé** : Réduction rapide de l'hyperactivation physiologique en un geste, détection contextuelle qui écarte l'activité sportive grâce au mouvement, continuité de service 100 % hors ligne, et respect strict de la vie privée.

---

## 2. Expérience utilisateur et charte graphique

### Parcours utilisateur clés

1. **Accueil → Crise immédiate (Étape 1)** : Depuis l'écran principal (`الرئيسية`), l'utilisatrice consulte ses constantes en direct (pouls, GSR, température + mini-courbe) synchronisées avec la montre. En cas de montée d'angoisse, un appui sur le grand bouton orange « أنا في نوبة الآن » ou un déclenchement depuis la montre ouvre immédiatement le guidage de crise (Respiration 4-2-6 ou alerte).
2. **Respiration guidée 4-2-6 synchronisée au poignet (Étape 1)** : Cercle concentrique fluide rythmant 5 cycles (`شهيق 4` → `احبس 2` → `زفير 6`), synthèse vocale arabe désactivable, impulsions haptiques visuelles et vibration navigateur synchronisées avec l'écran « التنفس على المعصم » de la montre, baisse progressive du pouls en direct, pause et transition directe vers l'ancrage (`التأريض ←`).
3. **Urgence en un geste (Étape 1)** : Accès direct à l'appel de la personne de confiance (« اتصلي بأمّي »), contact rapide du psychologue, numéros d'urgence algériens (`14` et `1021` Protection civile, `17` Police, `1055` Gendarmerie), interrupteur de partage de position GPS en direct et bandeau de prévention suicide/automutilation.
4. **Parcours complet des étapes suivantes (Étapes 2 et 3)** : Alerte montre plein écran avec compte à rebours SMS de 3 minutes, exercice d'ancrage 5-4-3-2-1, dialogue compagnon IA sur 7 phases avec détecteurs de risque locaux, journal mensuel des crises avec ajout manuel, rapport clinique exportable en PDF avec contrôle de partage biométrique, onboarding 3 étapes et écran « À propos ».

### Identité visuelle et système de design

- **Direction esthétique** : Douce, rassurante, cliniquement lisible et fidèle aux 10 maquettes fournies — aucun encombrement visuel, zéro badge décoratif superflu, contraste texte/fond supérieur ou égal à `4,5:1`.
- **Palette de couleurs** (distribution 60-30-10) :
  - Fond principal apaisant (`--bg-canvas`) : `#F4F7FD`
  - Surfaces cartes blanches (`--bg-card`) : `#FFFFFF` (rayons `16px` à `22px`, élévation unique légère)
  - Bleu nuit profond (`--bg-navy`) : `#13224A` (carte des constantes vitales, en-tête onboarding, alerte montre, boîtier montre OLED)
  - Bleu calme secondaire (`--color-primary`) : `#2F6FD0` (actions secondaires, cercle de respiration, navigation active)
  - Bleus doux (`--color-soft-blue` / `--color-ice`) : `#9CC3F5` et `#E6EFFC` (halos respiratoires, conseil du jour, encarts informatifs)
  - Orange brûlé d'action / urgence (`--color-urgent`) : `#C2410C` (bouton « أنا في نوبة الآن », appels d'urgence, confirmations critiques)
  - Texte principal `#0F1B38` et texte secondaire `#55627A`
- **Typographie et localisation RTL** :
  - Interface **100 % en arabe** (`dir="rtl"`, `lang="ar"`), police **IBM Plex Sans Arabic** (graisses `400`, `600`, `700`).
  - **Chiffres occidentaux (0-9)** forcés partout avec alignement tabulaire (`font-variant-numeric: tabular-nums`) pour la stabilité des compteurs de respiration et des mesures biométriques.
- **Compagnons illustrés** : Les trois avatars cartoon fidèles aux maquettes — **« نسمة »** (nuage doux), **« حكيم »** (hibou sage) et **« لولو »** (chatte enjouée) — déclinés selon trois humeurs (`calme`, `heureux`, `inquiet`).
- **Ergonomie tactile et mise en page adaptative** :
  - Zones tactiles d'au moins `44 × 44 px` (et `48 px+` sur les actions critiques), barre de navigation basse fixe à 4 onglets (`الرئيسية` / `المرافق` / `السجلّ` / `الطوارئ`) respectant le plafond de 15 % de hauteur fixe sur mobile.
  - **Sur grand écran (bureau)** : Mise en page équilibrée à 2 colonnes (application mobile RTL interactive à droite + **simulateur de montre connectée ESP32 OLED** et panneau de scénarios physiologiques à gauche) pour tester le couplage montre-téléphone en direct sans espace vide.
  - **Sur petit écran (mobile)** : Application mobile plein écran bord à bord avec bascule rapide vers la vue montre.

---

## 3. Décisions clés et compromis techniques

- **Couplage temps réel Montre ESP32 ↔ Téléphone**
  - *Approche choisie* : Un moteur de télémétrie partagé simule les capteurs (`MAX30102` pouls/SpO2, `Grove GSR` conductance, `MLX90614` température cutanée, `MPU-6050` mouvement) et calcule les caractéristiques sur fenêtre glissante de 60 s (pas de 15 s) face à une ligne de base personnelle. Des boutons de scénario (« Calme », « Effort physique / escaliers », « Montée de panique ») permettent de démontrer en direct l'exclusion de l'effort physique et le déclenchement d'une alerte.
  - *Pourquoi* : Permet à l'utilisatrice et au jury de Master 2 d'observer concrètement la chaîne de détection physiologique et la synchronisation de la respiration sur la montre sans matériel physique branché.
- **Sécurité clinique du compagnon IA (7 phases)**
  - *Approche choisie* : Pipeline à 3 couches : (1) détecteurs regex locaux arabe + darija pour risque suicidaire/automutilation (redirection immédiate vers Urgence + message fixe) et signaux médicaux d'alarme (recommandation immédiate d'appeler le `14`), exécutés **avant** toute requête réseau ; (2) anonymisation des messages (suppression noms/numéros) puis appel au proxy Express `/api/companion/chat` utilisant Gemini (`gemini-4-hydrogen`, `store: false`) ; (3) bascule transparente vers un moteur de protocole déterministe hors ligne couvrant les 7 phases si la connexion échoue ou si le mode hors ligne est activé.
  - *Pourquoi* : Garantit la sécurité psychologique et médicale même sans Internet et empêche toute fuite de clé API ou de données nominatives.
- **Voix arabe et retour haptique navigateur**
  - *Approche choisie* : Synthèse vocale via l'API Web Speech (`ar-DZ` / `ar`) avec bouton muet permanent, saisie vocale arabe dans le chat, et vibrations via `navigator.vibrate` doublées d'un retour haptique visuel sur le boîtier de la montre.
  - *Pourquoi* : Fonctionne nativement dans le navigateur sans dépendance externe tout en restant fidèle à l'expérience mobile/montre.
- **Persistance locale et confidentialité (Loi 18-07)**
  - *Approche choisie* : Stockage local persistant dans le navigateur avec couche de chiffrement optionnelle via Web Crypto API, consentement explicite et révocable pour le partage biométrique, et réinitialisation complète en un clic.
  - *Pourquoi* : Respecte le principe « local par défaut » exigé par le cahier des charges clinique.

---

## 4. Architecture technique et modèle de données

### Diagramme d'architecture globale

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                   NAVIGATEUR — APPLICATION RTL (REACT)                  │
│                                                                         │
│  ┌────────────────────────────────┐  ┌───────────────────────────────┐  │
│  │  Moteur Biométrique & Montre   │  │   Store Local & Sécurité      │  │
│  │  • Capteurs simulés (HR, GSR,  │  │   • Profil & Compagnon        │  │
│  │    Temp, Accél. MPU-6050)      │  │   • Personne de confiance     │  │
│  │  • Fenêtre 60s / pas 15s       │  │   • Journal des crises        │  │
│  │  • Baseline 7j + filtre effort │  │   • Consentements (Loi 18-07) │  │
│  │  • Score seuil alerte crise    │  │   • Stockage local chiffrable │  │
│  └───────────────┬────────────────┘  └───────────────┬───────────────┘  │
│                  │ État temps réel partagé           │                  │
│                  ▼                                   ▼                  │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │               Coque Applicative RTL + Navigation (4 onglets)      │  │
│  │                                                                   │  │
│  │  [Étape 1 — Prioritaire]                                          │  │
│  │   • Écran Principal (Constantes, mini-courbe, CTA Crise, Conseil) │  │
│  │   • Respiration 4-2-6 (5 cycles, TTS arabe, haptique montre)      │  │
│  │   • Urgence (Proche, Psy, 14/1021/17/1055, GPS)                   │  │
│  │   • Simulateur Montre OLED (Normal / Alerte / Respiration)        │  │
│  │                                                                   │  │
│  │  [Étapes 2 & 3 — Progressives]                                    │  │
│  │   • Alerte Montre (compte à rebours 3 min)  • Ancrage 5-4-3-2-1   │  │
│  │   • Compagnon 7 phases (Chat + Micro)       • Journal des crises  │  │
│  │   • Rapport Psychologue + Export PDF        • Onboarding & À propos│ │
│  └───────────────────────────────┬───────────────────────────────────┘  │
│                                  │                                      │
│                                  ▼                                      │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │  Gardes Cliniques Locales (AVANT tout appel réseau)               │  │
│  │  1. Regex Risque Suicidaire/Automutilation ──► Écran Urgence      │  │
│  │  2. Regex Symptômes Médicaux d'Alarme      ──► Conseil Appel 14   │  │
│  │  3. Anonymiseur (masque noms & numéros)                           │  │
│  └──────────────┬────────────────────────────────────┬───────────────┘  │
└─────────────────┼────────────────────────────────────┼──────────────────┘
                  │ Si en ligne                        │ Si hors ligne / erreur
                  ▼                                    ▼
┌─────────────────────────────────────┐  ┌────────────────────────────────┐
│   SERVEUR EXPRESS (Proxy IA)        │  │  Moteur Protocole Hors Ligne   │
│   POST /api/companion/chat          │  │  Machine à états 7 phases PFA  │
│   • Clé GEMINI_API_KEY côté serveur │  │  (Réponses cliniques en arabe) │
│   • @google/genai Interactions API  │  └────────────────────────────────┘
│   • Modèle: gemini-4-hydrogen       │
│   • store: false (zéro rétention)   │
└─────────────────────────────────────┘
```

### Modèle de données principal

```text
┌───────────────────────────┐       ┌─────────────────────────────────┐
│ UserProfile               │       │ BiometricSnapshot (temps réel)  │
├───────────────────────────┤       ├─────────────────────────────────┤
│ firstName: string ("هبة") │       │ timestamp: number               │
│ companion: 'nesma'|'hakim'│       │ heartRateBpm: number (MAX30102) │
│            |'loulou'      │       │ spo2Pct: number (MAX30102)      │
│ trustedContact: {         │       │ gsrMicroSiemens: number (GSR)   │
│   name, relation, phone   │       │ skinTempC: number (MLX90614)    │
│ }                         │       │ motionLevel: number (MPU-6050)  │
│ psychologist: {           │       │ hrvRmssdMs: number              │
│   name, phone             │       │ state: 'calm'|'exercise'|'alert'│
│ }                         │       │ watchConnected: boolean         │
│ baseline: {               │       │ watchBatteryPct: number         │
│   hrMean, gsrMean,        │       │ panicScore: number (0..1)       │
│   tempMean, calibratedDays│       └─────────────────────────────────┘
│ }                         │
│ settings: {               │       ┌─────────────────────────────────┐
│   ttsEnabled: boolean     │       │ PanicEpisode (Journal)          │
│   autoSmsAfter3Min: bool  │       ├─────────────────────────────────┤
│   shareGpsOnSos: boolean  │       │ id: string                      │
│   shareBiometrics: boolean│       │ startedAt: ISO string           │
│   offlineOnly: boolean    │       │ durationMinutes: number         │
│   alertThreshold: number  │       │ peakHeartRate: number           │
│   postToolHeartRate: num  │       │ intensity: number (0..10)       │
│   consentAcceptedAt: ISO  │       │ trigger: string                 │
│ }                         │       │ automaticThought?: string       │
└───────────────────────────┘       │ toolUsed: 'breathe'|'ground'    │
                                    │           |'chat'|'sos'|'none'  │
┌───────────────────────────┐       │ hrDropBpm: number               │
│ CompanionSession (7 phases)│      │ source: 'watch'|'manual'        │
├───────────────────────────┤       └─────────────────────────────────┘
│ phase: 1 | 2 | 3 | 4 |    │
│        5 | 6 | 7          │       ┌─────────────────────────────────┐
│ intensityRating?: 0..10   │       │ BreathingSessionState           │
│ detectedTrigger?: string  │       ├─────────────────────────────────┤
│ automaticThought?: string │       │ phase: 'inhale'|'hold'|'exhale' │
│ startHeartRate: number    │       │ secondsRemaining: number        │
│ messages: ChatMessage[]   │       │ currentCycle: 1..5              │
│ safetyFlag?: 'suicide' |  │       │ isPaused: boolean               │
│              'medical'    │       │ startHr: number / liveHr: number│
└───────────────────────────┘       └─────────────────────────────────┘
```

### Cartographie des interactions clés (Étape 1)

1. **Écran Principal (`الرئيسية`)** :
   - Affiche la salutation dynamique selon l'heure, l'avatar choisi (humeur réactive à l'état physiologique), la carte bleu nuit des mesures en direct (pouls, GSR `µS`, température `°C`, batterie/état BLE et mini-courbe temps réel animée).
   - Bouton principal « أنا في نوبة الآن » : lance le parcours d'apaisement immédiat (Respiration 4-2-6 avec enregistrement du pouls initial).
   - Grille de 4 raccourcis (`تنفّس 4-2-6`, `تأريض 5-4-3-2-1`, `تحدّث مع نسمة`, `سجلّي`) + conseil du jour avec avatar « حكيم » + roue de réglages (choix rapide du compagnon, contact de confiance, synthèse vocale, mention À propos).
2. **Respiration 4-2-6 (`تمرين التنفس`)** :
   - Cycle automatisé `شهيق 4s` → `احبس 2s` → `زفير 6s` sur 5 cycles (`الدورة X من 5`), animation fluide du cercle concentrique, annonce vocale arabe à chaque phase (avec bouton couper le son), vibration synchronisée sur la montre (« التنفس على المعصم »), suivi du pouls qui redescend (`118 ← 96 · ينخفض`), bouton `إيقاف مؤقت` et bouton `التأريض ←`.
3. **Urgence (`الطوارئ`)** :
   - Bouton orange principal pour appeler la personne de confiance (`tel:` + fiche de confirmation/simulation d'appel intégrée pour démonstration web), carte bleu nuit pour appeler ou envoyer un SMS au psychologue, 4 cartes d'urgence algériennes (`14`, `1021`, `17`, `1055`), case à cocher `إرسال موقعي مع كل اتصال` utilisant l'API Géolocalisation du navigateur avec affichage des coordonnées prêtes à partager, et encart permanent d'urgence en cas d'idées d'automutilation.
4. **Simulateur de Montre ESP32 OLED (Panneau synchronisé)** :
   - Bascule automatiquement entre `الوضع العادي`, `تنبيه النوبة` et `التنفس على المعصم` selon l'état de l'application et permet de déclencher un scénario « Effort physique » (rejeté par le capteur de mouvement) ou « Montée de panique » (déclenche l'alerte au poignet et propose l'aide en un clic).

---

## Plan de livraison étape par étape

| Étape | Périmètre livré | Statut |
| :--- | :--- | :--- |
| **Étape 1** *(dès votre validation)* | Charte graphique RTL, police IBM Plex Sans Arabic, avatars personnalisés, moteur biométrique & montre ESP32 interactive, **Écran Principal**, **Respiration 4-2-6** et **Urgence** + barre de navigation | Prêt à développer |
| **Étape 2** | **Alerte de la montre** (compte à rebours 3 min), **Ancrage 5-4-3-2-1**, **Discussion Compagnon IA (7 phases)** avec proxy Express Gemini, détecteurs regex locaux et repli hors ligne | Planifié |
| **Étape 3** | **Journal des crises** (stats + histogramme + ajout manuel), **Rapport pour le psychologue** (courbes + export PDF), **Onboarding 3 étapes** et **À propos / Éthique Loi 18-07** | Planifié |
