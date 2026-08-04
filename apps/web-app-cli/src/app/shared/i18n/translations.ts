import { Lang } from '../domain/lang';
import { ActiveSide } from '../domain/active-side';
import { RepPhase } from '../../features/session/domain/rep-phase';

export interface Translations {
  subtitle: string;
  activateCamera: string;
  loadingModel: string;
  preparation: string;
  reps: string;
  exerciseDuration: string;
  startsIn: (s: number) => string;
  movementPhase: string;
  activeArm: string;
  kettlebellWeight: string;
  kettlebellWeightUnit: string;
  kettlebellWeightDecrease: string;
  kettlebellWeightIncrease: string;
  kettlebellCountLabel: string;
  kettlebellCountOne: string;
  kettlebellCountTwo: string;
  left: string;
  right: string;
  auto: string;
  movementTitle: string;
  step1: string;
  step1Desc: string;
  step2: string;
  step2Desc: string;
  step3: string;
  step3Desc: string;
  step4: string;
  step4Desc: string;
  plusOneRep: string;
  history: string;
  clearHistoryTitle: string;
  noHistory: string;
  start: string;
  startSession: string;
  loading: string;
  stop: string;
  reset: string;
  pause: string;
  resume: string;
  appName: string;
  footerTagline: string;
  footerRights: string;
  currentSession: string;
  sessionLabel: (day: number) => string;
  exerciseSelectLabel: string;
  sessionSetupTitle: string;
  sessionSetupSubtitle: string;
  sessionSetupFormatLabel: string;
  sessionSetupParametersLabel: string;
  sessionSetupSummaryLabel: string;
  sessionFormatMinutesUnit: string;
  sessionFormatSecondsUnit: string;
  sessionFormatRoundsLabel: string;
  sessionFormatWorkLabel: string;
  sessionFormatRestLabel: string;
  sessionFormatTimeCapLabel: string;
  sessionFormatTargetRepsLabel: string;
  sessionFormats: {
    amrap: string;
    emom: string;
    'for-time': string;
    tabata: string;
  };
  exercises: {
    'half-snatch': string;
    swing: string;
    'kb-clean': string;
    'kb-press': string;
    'pull-up': string;
    'chin-up': string;
    'back-squat': string;
    'front-squat': string;
    deadlift: string;
    rdl: string;
    pushup: string;
    lunges: string;
  };
  cameraViewLabel: string;
  cameraViewHelp: string;
  cameraViews: { front: string; profile: string };
  sequence: string;
  goal: string;
  repValid: string;
  inMovement: string;
  ready: string;
  stopSession: string;
  terminate: string;
  perfSidebar: string;
  frequency: string;
  repsPerMin: string;
  duration: string;
  maxPower: string;
  watts: string;
  repRate: string;
  currentMinute: string;
  thisMinute: string;
  recentHistory: string;
  set: string;
  navSession: string;
  navHistory: string;
  navPlan: string;
  navAnalysis: string;
  navSettings: string;
  navGames: string;
  navSync: string;
  navRecordings: string;
  recordingsPageTitle: string;
  recordingsPageSubtitle: string;
  recordingsEmptyTitle: string;
  recordingsEmptyHint: string;
  recordingsColStarted: string;
  recordingsColDuration: string;
  recordingsColSize: string;
  recordingsColActions: string;
  recordingsPlay: string;
  recordingsDownload: string;
  recordingsDelete: string;
  recordingsClearAll: string;
  recordingsConfirmDelete: string;
  recordingsConfirmClear: string;
  recordingsToggleOn: string;
  recordingsToggleOff: string;
  recordingsToggleOnHint: string;
  recordingsToggleOffHint: string;
  planPageSubtitle: string;
  planDays: string[];
  planNewSession: string;
  planEditSession: string;
  planEmptySlot: string;
  planNoteLabel: string;
  planNotePlaceholder: string;
  planSave: string;
  planCancel: string;
  planDelete: string;
  planDeleteConfirm: string;
  planStart: string;
  planToday: string;
  planTodayAgendaTitle: string;
  planTodayAgendaEmpty: string;
  planDuplicate: string;
  planDuplicateTitle: string;
  planDuplicateHelp: string;
  planDuplicateApply: string;
  syncPageTitle: string;
  syncPageSubtitle: string;
  syncBaseUrlLabel: string;
  syncBaseUrlHelp: string;
  syncApiKeyLabel: string;
  syncApiKeyHelp: string;
  syncNow: string;
  syncInProgress: string;
  syncLastAt: string;
  syncLocalCount: string;
  syncPushed: string;
  syncPulled: string;
  syncRemoteTotal: string;
  syncOk: string;
  syncFail: string;
  syncHowItWorksTitle: string;
  syncHowItWorks: string;
  gamesPageTitle: string;
  gamesPageSubtitle: string;
  gamesStart: string;
  gamesStop: string;
  gamesReset: string;
  gamesPlayer: string;
  gamesFailed: string;
  gamesWinnerLabel: string;
  gamesIdleHint: string;
  gamesFinishedHint: string;
  settingsPageTitle: string;
  settingsPageSubtitle: string;
  settingsElbowFixationLabel: string;
  settingsElbowFixationHelp: string;
  settingsSecondsUnit: string;
  settingsElbowAngleLabel: string;
  settingsElbowAngleHelp: string;
  settingsElbowAngleMin: string;
  settingsElbowAngleMax: string;
  settingsElbowAngleUnit: string;
  settingsElbowAngleReset: string;
  settingsPoseThicknessLabel: string;
  settingsPoseThicknessHelp: string;
  settingsPoseThicknessUnit: string;
  settingsRequireFullBodyLabel: string;
  settingsRequireFullBodyHelp: string;
  awaitingBodyTitle: string;
  awaitingBodyHint: string;
  cameraDistanceHint: string;
  lastMinuteWarning: string;
  settingsCountFailedRepsLabel: string;
  settingsCountFailedRepsHelp: string;
  navProfile: string;
  profileMenuOpen: string;
  profilePageTitle: string;
  profilePageSubtitle: string;
  profileSectionPersonal: string;
  profileSectionPersonalHelp: string;
  profileSectionPhysical: string;
  profileSectionPhysicalHelp: string;
  profileFirstName: string;
  profileLastName: string;
  profileEmail: string;
  profilePhone: string;
  profileBirthDate: string;
  profileAgeLabel: string;
  profileGender: string;
  profileGenderUnspecified: string;
  profileGenderFemale: string;
  profileGenderMale: string;
  profileGenderOther: string;
  profileHeight: string;
  profileWeight: string;
  profileBodyFat: string;
  profileBmi: string;
  profileSavedHint: string;
  profileSectionGoals: string;
  profileSectionGoalsHelp: string;
  profileWeeklySessionsTarget: string;
  profileRepsPerSessionTarget: string;
  profileWeeklyRepsTarget: string;
  profileKettlebellWeight: string;
  profileGoalTargetDate: string;
  profileGoalDescription: string;
  profileGoalDescriptionPlaceholder: string;
  profileGoalsSummary: string;
  profileGoalsSessionsUnit: string;
  profileGoalsRepsUnit: string;
  historyPageTitle: string;
  historyPageSubtitle: string;
  historyTotalSessions: string;
  historyTotalReps: string;
  historyTotalTime: string;
  historyAvgRate: string;
  historyColDate: string;
  historyColSide: string;
  historyColReps: string;
  historyColDuration: string;
  historyColRate: string;
  historyColActions: string;
  historyColFailed: string;
  historyColRpm: string;
  historyClearAll: string;
  historyConfirmClear: string;
  historyPagerAriaLabel: string;
  historyPagerShowing: string;
  historyPagerOf: string;
  historyPagerPage: string;
  historyPagerPrev: string;
  historyPagerNext: string;
  historyDelete: string;
  historyEmptyTitle: string;
  historyEmptyHint: string;
  historyModeLocal: string;
  historyModeRemote: string;
  historyRemoteRefresh: string;
  historyRemoteLoading: string;
  historyRemoteError: string;
  historyRemoteEmptyTitle: string;
  historyRemoteEmptyHint: string;
  historyRemoteReadOnly: string;
  historyDetailsTitle: string;
  historyDetailsClose: string;
  historyDetailsValidReps: string;
  historyDetailsFailedReps: string;
  historyDetailsDuration: string;
  historyDetailsAvgRate: string;
  historyDetailsRpmStats: string;
  historyDetailsPerMinute: string;
  historyDetailsPerMinuteEmpty: string;
  historyDetailsMinuteCol: string;
  historyDetailsRepsCol: string;
  historyDetailsCumulativeCol: string;
  historyDetailsShareCol: string;
  historyDetailsMinuteAvg: string;
  historyDetailsEdit: string;
  historyDetailsEditTitle: string;
  historyDetailsEditSave: string;
  historyDetailsEditCancel: string;
  historyDetailsEditKbCount: string;
  historyDetailsEditKbWeight: string;
  historyDetailsEditRecalcNotice: string;
  historyDetailsChartAvg: string;
  historyDetailsChartZoom: string;
  historyDetailsChartWide: string;
  historyDetailsChartCompact: string;
  historyDetailsPerMinuteTable: string;
  historyDetailsExport: string;
  historyDetailsKettlebell: string;
  historyDetailsKbCountOne: string;
  historyDetailsKbCountTwo: string;
  kgUnit: string;
  historyDetailsExportError: string;
  comingSoon: string;
  testCamera: string;
  testing: string;
  cameraTestOk: string;
  cameraTestFail: string;
  cameraResolution: string;
  cameraDevice: string;
  failedReps: string;
  durationModeElapsed: string;
  durationModeTimer: string;
  timerTotalLabel: string;
  timerCustomLabel: string;
  analyticsPageTitle: string;
  analyticsPageSubtitle: string;
  analyticsThisWeek: string;
  analyticsLastWeek: string;
  analyticsTrend: string;
  analyticsTrendSubtitle: string;
  analyticsBalance: string;
  analyticsBalanceSubtitle: string;
  analyticsHeatmap: string;
  analyticsHeatmapSubtitle: string;
  analyticsStreak: string;
  analyticsStreakUnit: string;
  analyticsBest: string;
  analyticsBestEmpty: string;
  analyticsGoalRate: string;
  analyticsLeft: string;
  analyticsRight: string;
  analyticsAuto: string;
  analyticsEmptyTitle: string;
  analyticsEmptyHint: string;
  weekdaysShort: string[];
  monthsShort: string[];
  phases: Record<RepPhase, string>;
  sides: Record<ActiveSide, string>;
  sideLetters: Record<ActiveSide, string>;
  remoteCamera: {
    toggleLabel: string;
    toggleHint: string;
    enabledBadge: string;
    waitingTitle: string;
    waitingDescription: string;
    scanQr: string;
    orOpenLink: string;
    copyLink: string;
    copied: string;
    cancel: string;
    title: string;
    instructions: string;
    connect: string;
    disconnect: string;
    flipCamera: string;
    front: string;
    back: string;
    error: string;
    cameraError: string;
    backHome: string;
    connectedTo: string;
    status: {
      idle: string;
      waiting: string;
      connecting: string;
      connected: string;
      error: string;
    };
  };
}

export const TRANSLATIONS: Record<Lang, Translations> = {
  fr: {
    subtitle: 'Compteur de répétitions kettlebell par vision par ordinateur',
    activateCamera: 'Activez la caméra pour commencer',
    loadingModel: 'Chargement du modèle IA…',
    preparation: 'Préparation',
    reps: 'Reps',
    exerciseDuration: 'Durée exercice',
    startsIn: (s) => `Démarre dans ${s}s`,
    movementPhase: 'Phase mouvement',
    activeArm: 'Main',
    kettlebellWeight: 'Poids',
    kettlebellWeightUnit: 'kg',
    kettlebellWeightDecrease: 'Diminuer le poids du kettlebell',
    kettlebellWeightIncrease: 'Augmenter le poids du kettlebell',
    kettlebellCountLabel: 'Nombre',
    kettlebellCountOne: '1 KB',
    kettlebellCountTwo: '2 KB',
    left: 'Gauche',
    right: 'Droite',
    auto: 'Auto',
    movementTitle: 'Mouvement half snatch KB',
    step1: 'Arrière-balancé',
    step1Desc: 'cloche entre les jambes',
    step2: 'Propulsion',
    step2Desc: 'extension des hanches',
    step3: 'Bras tendu',
    step3Desc: 'cloche au-dessus de la tête',
    step4: 'Descente',
    step4Desc: 'retour en balancé →',
    plusOneRep: '+1 rep',
    history: 'Historique des sessions',
    clearHistoryTitle: "Effacer l'historique",
    noHistory: 'Aucune session enregistrée pour le moment.',
    start: 'Démarrer',
    startSession: 'Démarrer la session',
    loading: 'Chargement…',
    stop: 'Arrêter',
    reset: 'Réinitialiser',
    pause: 'Pause',
    resume: 'Reprendre',
    appName: 'Snatch Monitor',
    footerTagline: 'Coach IA pour le half-snatch kettlebell',
    footerRights: 'Tous droits réservés',
    currentSession: 'Séance actuelle',
    sessionLabel: (_d) => `Half Snatch Marathon`,
    exerciseSelectLabel: 'Exercice',
    sessionSetupTitle: 'Configurer la session',
    sessionSetupSubtitle: 'Choisissez le format puis ajustez les paramètres avant de lancer le chronomètre.',
    sessionSetupFormatLabel: 'Format',
    sessionSetupParametersLabel: 'Paramètres du format',
    sessionSetupSummaryLabel: 'Résumé',
    sessionFormatMinutesUnit: 'min',
    sessionFormatSecondsUnit: 's',
    sessionFormatRoundsLabel: 'Rounds',
    sessionFormatWorkLabel: 'Travail',
    sessionFormatRestLabel: 'Repos',
    sessionFormatTimeCapLabel: 'Time cap',
    sessionFormatTargetRepsLabel: 'Objectif reps',
    sessionFormats: {
      amrap: 'AMRAP',
      emom: 'EMOM',
      'for-time': 'FOR TIME',
      tabata: 'TABATA',
    },
    exercises: {
      'half-snatch': 'Half Snatch',
      swing: 'Swing',
      'kb-clean': 'KB Clean',
      'kb-press': 'KB Press',
      'pull-up': 'Traction (pronation)',
      'chin-up': 'Traction (supination)',
      'back-squat': 'Back Squat',
      'front-squat': 'Front Squat',
      deadlift: 'Soulevé de terre',
      rdl: 'Soulevé de terre roumain',
      pushup: 'Pompes',
      lunges: 'Fentes',
    },
    cameraViewLabel: 'Vue caméra',
    cameraViewHelp: 'En vue de profil, la validation de l\u2019extension du coude est désactivée (mesure faussée par la perspective).',
    cameraViews: { front: 'Face', profile: 'Profil' },
    sequence: 'Séquence',
    goal: 'Objectif',
    repValid: 'Rep valide',
    inMovement: 'En mouvement…',
    ready: 'Prêt',
    stopSession: 'Arrêter la séance',
    terminate: 'Terminer',
    perfSidebar: 'Performance',
    frequency: 'Fréquence',
    repsPerMin: 'reps/min',
    duration: 'Durée',
    maxPower: 'Puissance max',
    watts: 'W',
    repRate: 'Cadence',
    currentMinute: 'Minute en cours',
    thisMinute: 'cette minute',
    recentHistory: 'Historique récent',
    set: 'Set',
    navSession: 'Séance live',
    navHistory: 'Historique',
    navPlan: "Plan d'entraînement",
    navAnalysis: 'Analyses avancées',
    navSettings: 'Paramètres',
    navGames: 'Jeu',
    navSync: 'Sync',
    navRecordings: 'Vidéos',
    recordingsPageTitle: 'Vidéos enregistrées',
    recordingsPageSubtitle: '3 minutes de vidéo capturées toutes les 10 minutes pendant vos sessions.',
    recordingsEmptyTitle: 'Aucune vidéo pour le moment',
    recordingsEmptyHint: 'Démarrez une session : la première capture commence immédiatement, puis toutes les 10 minutes.',
    recordingsColStarted: 'Démarrée le',
    recordingsColDuration: 'Durée',
    recordingsColSize: 'Taille',
    recordingsColActions: 'Actions',
    recordingsPlay: 'Lire',
    recordingsDownload: 'Télécharger',
    recordingsDelete: 'Supprimer',
    recordingsClearAll: 'Tout effacer',
    recordingsConfirmDelete: 'Supprimer cette vidéo ?',
    recordingsConfirmClear: 'Supprimer toutes les vidéos enregistrées ?',
    recordingsToggleOn: 'Enregistrement activé',
    recordingsToggleOff: 'Enregistrement désactivé',
    recordingsToggleOnHint: 'Capture vidéo : 3 min toutes les 10 min. Cliquez pour désactiver.',
    recordingsToggleOffHint: 'Aucune vidéo ne sera enregistrée. Cliquez pour activer.',
    planPageSubtitle: 'Planifiez vos séances de la semaine et démarrez-les en un clic.',
    planDays: ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'],
    planNewSession: 'Nouvelle séance',
    planEditSession: 'Modifier la séance',
    planEmptySlot: 'Ajouter une séance',
    planNoteLabel: 'Note (optionnel)',
    planNotePlaceholder: 'Ex. focus technique, augmenter le poids…',
    planSave: 'Enregistrer',
    planCancel: 'Annuler',
    planDelete: 'Supprimer',
    planDeleteConfirm: 'Supprimer cette séance planifiée ?',
    planStart: 'Démarrer',
    planToday: "Aujourd'hui",
    planTodayAgendaTitle: 'Séances du jour',
    planTodayAgendaEmpty: 'Aucune séance planifiée aujourd\'hui.',
    planDuplicate: 'Dupliquer',
    planDuplicateTitle: 'Dupliquer la séance',
    planDuplicateHelp: 'Choisissez les jours cibles pour copier cette séance.',
    planDuplicateApply: 'Dupliquer',
    syncPageTitle: 'Synchronisation',
    syncPageSubtitle: "Sauvegardez et fusionnez l'historique avec le backend Azure Functions / MongoDB",
    syncBaseUrlLabel: 'URL du backend',
    syncBaseUrlHelp: "Ex. http://localhost:7071 (par défaut). Le service expose /api/sessions et /api/sessions/sync.",
    syncApiKeyLabel: 'Clé API (optionnel)',
    syncApiKeyHelp: 'Renseignez cette clé uniquement si le backend exige le header x-api-key.',
    syncNow: 'Synchroniser maintenant',
    syncInProgress: 'Synchronisation…',
    syncLastAt: 'Dernière synchro',
    syncLocalCount: 'Local',
    syncPushed: 'Envoyés',
    syncPulled: 'Récupérés',
    syncRemoteTotal: 'Total distant',
    syncOk: 'Synchronisation réussie.',
    syncFail: 'La synchronisation a échoué.',
    syncHowItWorksTitle: 'Comment ça marche',
    syncHowItWorks: "Vos sessions locales sont envoyées au backend (upsert par identifiant), puis l'ensemble fusionné est récupéré et remplace votre cache local. La fusion est idempotente : vous pouvez resynchroniser sans risque.",
    gamesPageTitle: 'Mode Jeu',
    gamesPageSubtitle: 'Deux athlètes, premier à 100 reps gagne',
    gamesStart: 'Lancer la partie',
    gamesStop: 'Arrêter',
    gamesReset: 'Réinitialiser',
    gamesPlayer: 'Joueur',
    gamesFailed: 'Échouées',
    gamesWinnerLabel: 'Vainqueur',
    gamesIdleHint: 'Placez deux athlètes côte à côte devant la caméra puis lancez la partie.',
    gamesFinishedHint: 'Bravo \u2014 100 reps atteintes !',
    settingsPageTitle: 'Paramètres',
    settingsPageSubtitle: 'Personnalisez la détection et la validation des répétitions',
    settingsElbowFixationLabel: 'Temps de fixation du coude',
    settingsElbowFixationHelp: 'Durée minimale en position bras tendu au-dessus de la tête. Si la répétition ne respecte pas ce temps, elle est comptée comme échouée.',
    settingsSecondsUnit: 'sec',
    settingsElbowAngleLabel: 'Plage d\u2019angle du coude',
    settingsElbowAngleHelp: 'Plage d\u2019angle (en degrés) considérée comme bras tendu lors de la fixation au-dessus de la tête. 180\u00b0 correspond à un bras parfaitement aligné.',
    settingsElbowAngleMin: 'Min',
    settingsElbowAngleMax: 'Max',
    settingsElbowAngleUnit: '\u00b0',
    settingsElbowAngleReset: 'Réinitialiser',
    settingsPoseThicknessLabel: 'Épaisseur du tracé MediaPipe',
    settingsPoseThicknessHelp: 'Largeur (en pixels) des lignes du squelette et du contour des points-clés dessinés par-dessus la caméra.',
    settingsPoseThicknessUnit: 'px',
    settingsRequireFullBodyLabel: 'Démarrer uniquement quand le corps est entièrement visible',
    settingsRequireFullBodyHelp: 'Le compte à rebours ne démarre que lorsque la tête, les épaules, les hanches et les chevilles de l\u2019athlète sont visibles dans le champ de la caméra.',
    awaitingBodyTitle: 'En attente de l\u2019athlète',
    awaitingBodyHint: 'Placez tout votre corps dans le cadre pour démarrer le compte à rebours.',
    cameraDistanceHint: 'Placez-vous entre 1,20 m et 1,50 m de la caméra.',
    lastMinuteWarning: 'Dernière minute !',
    settingsCountFailedRepsLabel: 'Compter les répétitions non valides',
    settingsCountFailedRepsHelp: 'Quand cette option est désactivée, les tentatives qui n\u2019atteignent pas le critère de validation (premier bip de fixation du bras) ne sont plus comptabilisées comme répétitions ratées.',
    navProfile: 'Profil',
    profileMenuOpen: 'Mon compte',
    profilePageTitle: 'Mon profil',
    profilePageSubtitle: 'Renseignez vos informations personnelles et physiques',
    profileSectionPersonal: 'Informations personnelles',
    profileSectionPersonalHelp: 'Pour vous identifier et vous contacter.',
    profileSectionPhysical: 'Données physiques',
    profileSectionPhysicalHelp: 'Utilisées pour personnaliser vos statistiques d\u2019entra\u00eenement.',
    profileFirstName: 'Pr\u00e9nom',
    profileLastName: 'Nom',
    profileEmail: 'E-mail',
    profilePhone: 'T\u00e9l\u00e9phone',
    profileBirthDate: 'Date de naissance',
    profileAgeLabel: 'Âge',
    profileGender: 'Genre',
    profileGenderUnspecified: 'Non sp\u00e9cifi\u00e9',
    profileGenderFemale: 'Femme',
    profileGenderMale: 'Homme',
    profileGenderOther: 'Autre',
    profileHeight: 'Taille',
    profileWeight: 'Poids',
    profileBodyFat: 'Masse grasse',
    profileBmi: 'IMC',
    profileSavedHint: 'Vos donn\u00e9es sont enregistr\u00e9es localement dans le navigateur.',
    profileSectionGoals: 'Objectifs d\u2019entra\u00eenement',
    profileSectionGoalsHelp: 'Fixez vos cibles pour suivre votre progression.',
    profileWeeklySessionsTarget: 'Sessions / semaine',
    profileRepsPerSessionTarget: 'Reps / session',
    profileWeeklyRepsTarget: 'Reps / semaine',
    profileKettlebellWeight: 'Poids du kettlebell',
    profileGoalTargetDate: 'Date cible',
    profileGoalDescription: 'Objectif personnel',
    profileGoalDescriptionPlaceholder: 'Ex. : tenir 100 reps en moins de 5 minutes',
    profileGoalsSummary: 'R\u00e9sum\u00e9 hebdomadaire',
    profileGoalsSessionsUnit: 'sessions',
    profileGoalsRepsUnit: 'reps',
    historyPageTitle: 'Historique des séances',
    historyPageSubtitle: 'Toutes vos sessions enregistrées',
    historyTotalSessions: 'Sessions',
    historyTotalReps: 'Reps cumulées',
    historyTotalTime: 'Temps total',
    historyAvgRate: 'Cadence moy.',
    historyColDate: 'Date',
    historyColSide: 'Main',
    historyColReps: 'Reps',
    historyColDuration: 'Durée',
    historyColRate: 'Cadence',
    historyColActions: '',
    historyColFailed: 'Échouées',
    historyColRpm: 'RPM min/moy/max',
    historyClearAll: 'Tout effacer',
    historyConfirmClear: "Effacer l'intégralité de l'historique ?",
    historyPagerAriaLabel: "Pagination de l'historique",
    historyPagerShowing: 'Affichage',
    historyPagerOf: 'sur',
    historyPagerPage: 'Page',
    historyPagerPrev: 'Précédent',
    historyPagerNext: 'Suivant',
    historyDelete: 'Supprimer',
    historyEmptyTitle: 'Aucune séance enregistrée',
    historyEmptyHint: 'Lancez une séance live pour commencer à remplir votre historique.',
    historyModeLocal: 'Local',
    historyModeRemote: 'Distant',
    historyRemoteRefresh: 'Rafraîchir',
    historyRemoteLoading: 'Chargement depuis le backend…',
    historyRemoteError: 'Impossible de joindre le backend',
    historyRemoteEmptyTitle: 'Aucune séance distante',
    historyRemoteEmptyHint: 'Synchronisez vos séances locales depuis l\u2019onglet Sync pour les voir ici.',
    historyRemoteReadOnly: 'Lecture seule',
    historyDetailsTitle: 'D\u00e9tails de la s\u00e9ance',
    historyDetailsClose: 'Fermer',
    historyDetailsValidReps: 'Reps valides',
    historyDetailsFailedReps: 'Reps \u00e9chou\u00e9es',
    historyDetailsDuration: 'Dur\u00e9e',
    historyDetailsAvgRate: 'Cadence moyenne',
    historyDetailsRpmStats: 'RPM min / moy / max',
    historyDetailsPerMinute: 'Reps par minute',
    historyDetailsPerMinuteEmpty: 'Aucun d\u00e9tail minute par minute n\u2019est disponible pour cette s\u00e9ance.',
    historyDetailsMinuteCol: 'Minute',
    historyDetailsRepsCol: 'Reps',
    historyDetailsCumulativeCol: 'Cumul',
    historyDetailsShareCol: 'Part',
    historyDetailsMinuteAvg: 'Moyenne / Total',
    historyDetailsEdit: 'Modifier',
    historyDetailsEditTitle: 'Modifier la séance',
    historyDetailsEditSave: 'Enregistrer',
    historyDetailsEditCancel: 'Annuler',
    historyDetailsEditKbCount: 'Nombre de KB',
    historyDetailsEditKbWeight: 'Poids KB (kg)',
    historyDetailsEditRecalcNotice: 'Les statistiques par minute et la cadence moyenne seront recalculées automatiquement.',
    historyDetailsChartAvg: 'Moyenne',
    historyDetailsChartZoom: 'Zoom',
    historyDetailsChartWide: 'Étendu',
    historyDetailsChartCompact: 'Compact',
    historyDetailsPerMinuteTable: 'Détail par minute',
    historyDetailsExport: 'Exporter en image',
    historyDetailsKettlebell: 'Kettlebell',
    historyDetailsKbCountOne: '1 KB',
    historyDetailsKbCountTwo: '2 KB',
    kgUnit: 'kg',
    historyDetailsExportError: "Échec de l'export en image",
    comingSoon: 'Bientôt disponible',
    testCamera: 'Tester la caméra',
    testing: 'Test en cours…',
    cameraTestOk: 'Caméra opérationnelle',
    cameraTestFail: "Échec d'accès à la caméra",
    cameraResolution: 'Résolution',
    cameraDevice: 'Appareil',
    failedReps: 'Échouées',
    durationModeElapsed: 'Chrono',
    durationModeTimer: 'Minuteur',
    timerTotalLabel: 'Préréglage',
    timerCustomLabel: 'Personnalisé',
    analyticsPageTitle: 'Analyses avancées',
    analyticsPageSubtitle: 'Tendances, équilibre et progression',
    analyticsThisWeek: 'Cette semaine',
    analyticsLastWeek: 'Semaine précédente',
    analyticsTrend: 'Évolution des reps',
    analyticsTrendSubtitle: '14 dernières sessions',
    analyticsBalance: 'Équilibre des mains',
    analyticsBalanceSubtitle: 'Répartition des reps',
    analyticsHeatmap: "Carte d'activité",
    analyticsHeatmapSubtitle: '12 dernières semaines',
    analyticsStreak: 'Série en cours',
    analyticsStreakUnit: 'jours',
    analyticsBest: 'Meilleure session',
    analyticsBestEmpty: 'Pas encore de record',
    analyticsGoalRate: 'Objectifs atteints',
    analyticsLeft: 'Gauche',
    analyticsRight: 'Droite',
    analyticsAuto: 'Auto',
    analyticsEmptyTitle: 'Pas encore de données',
    analyticsEmptyHint: "Réalisez quelques séances pour débloquer vos analyses.",
    weekdaysShort: ['L', 'M', 'M', 'J', 'V', 'S', 'D'],
    monthsShort: ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'],
    phases: {
      waiting:   'En attente',
      backswing: 'Arrière-balancé',
      drive:     'Propulsion',
      overhead:  'Bras tendu',
      descent:   'Descente',
    },
    sides: { left: 'Gauche', right: 'Droite', auto: 'Auto' },
    sideLetters: { left: 'G', right: 'D', auto: 'A' },
    remoteCamera: {
      toggleLabel: 'Caméra distante',
      toggleHint: 'Utiliser la caméra d\u2019un téléphone ou d\u2019un autre appareil',
      enabledBadge: 'Distante',
      waitingTitle: 'En attente de la caméra distante',
      waitingDescription: 'Scannez le QR code avec votre téléphone ou ouvrez le lien ci-dessous pour partager sa caméra.',
      scanQr: 'Scannez ce QR code avec votre téléphone',
      orOpenLink: 'ou ouvrez ce lien',
      copyLink: 'Copier le lien',
      copied: 'Copié !',
      cancel: 'Annuler',
      title: 'Caméra distante',
      instructions: 'Autorisez l\u2019accès à la caméra puis touchez « Connecter » pour envoyer le flux à votre session live.',
      connect: 'Connecter',
      disconnect: 'Déconnecter',
      flipCamera: 'Changer de caméra',
      front: 'avant',
      back: 'arrière',
      error: 'Erreur de connexion',
      cameraError: 'Erreur caméra',
      backHome: 'Accueil',
      connectedTo: 'Session :',
      status: {
        idle: 'Inactif',
        waiting: 'En attente d\u2019un téléphone…',
        connecting: 'Connexion…',
        connected: 'Connecté',
        error: 'Erreur',
      },
    },
  },
  en: {
    subtitle: 'Kettlebell rep counter using computer vision',
    activateCamera: 'Turn on the camera to start',
    loadingModel: 'Loading AI model…',
    preparation: 'Get ready',
    reps: 'Reps',
    exerciseDuration: 'Exercise duration',
    startsIn: (s) => `Starts in ${s}s`,
    movementPhase: 'Movement phase',
    activeArm: 'Hand',
    kettlebellWeight: 'Weight',
    kettlebellWeightUnit: 'kg',
    kettlebellWeightDecrease: 'Decrease kettlebell weight',
    kettlebellWeightIncrease: 'Increase kettlebell weight',
    kettlebellCountLabel: 'Count',
    kettlebellCountOne: '1 KB',
    kettlebellCountTwo: '2 KB',
    left: 'Left',
    right: 'Right',
    auto: 'Auto',
    movementTitle: 'Half snatch KB movement',
    step1: 'Backswing',
    step1Desc: 'bell between the legs',
    step2: 'Drive',
    step2Desc: 'hip extension',
    step3: 'Overhead',
    step3Desc: 'bell above the head',
    step4: 'Descent',
    step4Desc: 'back to swing →',
    plusOneRep: '+1 rep',
    history: 'Session history',
    clearHistoryTitle: 'Clear history',
    noHistory: 'No session recorded yet.',
    start: 'Start',
    startSession: 'Start session',
    loading: 'Loading…',
    stop: 'Stop',
    reset: 'Reset',
    pause: 'Pause',
    resume: 'Resume',
    appName: 'Snatch Monitor',
    footerTagline: 'AI coach for kettlebell half-snatch',
    footerRights: 'All rights reserved',
    currentSession: 'Current session',
    sessionLabel: (_d) => `Half Snatch Marathon`,
    exerciseSelectLabel: 'Exercise',
    sessionSetupTitle: 'Set up the session',
    sessionSetupSubtitle: 'Pick a format and fine-tune its parameters before starting the timer.',
    sessionSetupFormatLabel: 'Format',
    sessionSetupParametersLabel: 'Format parameters',
    sessionSetupSummaryLabel: 'Summary',
    sessionFormatMinutesUnit: 'min',
    sessionFormatSecondsUnit: 's',
    sessionFormatRoundsLabel: 'Rounds',
    sessionFormatWorkLabel: 'Work',
    sessionFormatRestLabel: 'Rest',
    sessionFormatTimeCapLabel: 'Time cap',
    sessionFormatTargetRepsLabel: 'Target reps',
    sessionFormats: {
      amrap: 'AMRAP',
      emom: 'EMOM',
      'for-time': 'FOR TIME',
      tabata: 'TABATA',
    },
    exercises: {
      'half-snatch': 'Half Snatch',
      swing: 'Swing',
      'kb-clean': 'KB Clean',
      'kb-press': 'KB Press',
      'pull-up': 'Pull-up',
      'chin-up': 'Chin-up',
      'back-squat': 'Back Squat',
      'front-squat': 'Front Squat',
      deadlift: 'Deadlift',
      rdl: 'Romanian Deadlift',
      pushup: 'Push-up',
      lunges: 'Lunges',
    },
    cameraViewLabel: 'Camera view',
    cameraViewHelp: 'In profile view, elbow-extension validation is disabled (perspective makes the angle unreliable).',
    cameraViews: { front: 'Front', profile: 'Profile' },
    sequence: 'Sequence',
    goal: 'Goal',
    repValid: 'Rep valid',
    inMovement: 'In motion…',
    ready: 'Ready',
    stopSession: 'Stop session',
    terminate: 'End',
    perfSidebar: 'Performance',
    frequency: 'Frequency',
    repsPerMin: 'reps/min',
    duration: 'Duration',
    maxPower: 'Max power',
    watts: 'W',
    repRate: 'Rep rate',
    currentMinute: 'Current minute',
    thisMinute: 'this minute',
    recentHistory: 'Recent history',
    set: 'Set',
    navSession: 'Live session',
    navHistory: 'History',
    navPlan: 'Training plan',
    navAnalysis: 'Advanced analytics',
    navSettings: 'Settings',
    navGames: 'Games',
    navSync: 'Sync',
    navRecordings: 'Recordings',
    recordingsPageTitle: 'Recorded videos',
    recordingsPageSubtitle: '3 minutes of video captured every 10 minutes during your sessions.',
    recordingsEmptyTitle: 'No recordings yet',
    recordingsEmptyHint: 'Start a session \u2014 the first capture begins immediately, then every 10 minutes.',
    recordingsColStarted: 'Started at',
    recordingsColDuration: 'Duration',
    recordingsColSize: 'Size',
    recordingsColActions: 'Actions',
    recordingsPlay: 'Play',
    recordingsDownload: 'Download',
    recordingsDelete: 'Delete',
    recordingsClearAll: 'Clear all',
    recordingsConfirmDelete: 'Delete this recording?',
    recordingsConfirmClear: 'Delete all recorded videos?',
    recordingsToggleOn: 'Recording on',
    recordingsToggleOff: 'Recording off',
    recordingsToggleOnHint: 'Video capture: 3 min every 10 min. Click to disable.',
    recordingsToggleOffHint: 'No video will be recorded. Click to enable.',
    planPageSubtitle: 'Plan your weekly workouts and start them in one click.',
    planDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    planNewSession: 'New session',
    planEditSession: 'Edit session',
    planEmptySlot: 'Add a session',
    planNoteLabel: 'Note (optional)',
    planNotePlaceholder: 'E.g. focus on technique, increase weight…',
    planSave: 'Save',
    planCancel: 'Cancel',
    planDelete: 'Delete',
    planDeleteConfirm: 'Delete this planned session?',
    planStart: 'Start',
    planToday: 'Today',
    planTodayAgendaTitle: 'Today\'s sessions',
    planTodayAgendaEmpty: 'No sessions planned for today.',
    planDuplicate: 'Duplicate',
    planDuplicateTitle: 'Duplicate session',
    planDuplicateHelp: 'Choose target days to copy this session.',
    planDuplicateApply: 'Duplicate',
    syncPageTitle: 'Sync',
    syncPageSubtitle: 'Back up and merge your history with the Azure Functions / MongoDB backend',
    syncBaseUrlLabel: 'Backend URL',
    syncBaseUrlHelp: 'e.g. http://localhost:7071 (default). The service exposes /api/sessions and /api/sessions/sync.',
    syncApiKeyLabel: 'API key (optional)',
    syncApiKeyHelp: 'Set this only if the backend requires the x-api-key header.',
    syncNow: 'Sync now',
    syncInProgress: 'Syncing\u2026',
    syncLastAt: 'Last sync',
    syncLocalCount: 'Local',
    syncPushed: 'Pushed',
    syncPulled: 'Pulled',
    syncRemoteTotal: 'Remote total',
    syncOk: 'Sync succeeded.',
    syncFail: 'Sync failed.',
    syncHowItWorksTitle: 'How it works',
    syncHowItWorks: 'Local sessions are pushed to the backend (upsert by id), then the merged set is pulled back and replaces your local cache. The merge is idempotent \u2014 it\u2019s safe to re-sync.',
    gamesPageTitle: 'Games mode',
    gamesPageSubtitle: 'Two athletes, first to 100 reps wins',
    gamesStart: 'Start game',
    gamesStop: 'Stop',
    gamesReset: 'Reset',
    gamesPlayer: 'Player',
    gamesFailed: 'Failed',
    gamesWinnerLabel: 'Winner',
    gamesIdleHint: 'Place two athletes side by side in front of the camera, then start the game.',
    gamesFinishedHint: 'Nice work \u2014 100 reps reached!',
    settingsPageTitle: 'Settings',
    settingsPageSubtitle: 'Customize rep detection and validation',
    settingsElbowFixationLabel: 'Elbow lockout hold time',
    settingsElbowFixationHelp: 'Minimum time the arm must stay locked overhead. If the rep doesn\u2019t hold long enough, it counts as a miss.',
    settingsSecondsUnit: 'sec',
    settingsElbowAngleLabel: 'Elbow angle range',
    settingsElbowAngleHelp: 'Angle range (in degrees) considered a fully locked arm during the overhead fixation. 180\u00b0 means a perfectly straight arm.',
    settingsElbowAngleMin: 'Min',
    settingsElbowAngleMax: 'Max',
    settingsElbowAngleUnit: '\u00b0',
    settingsElbowAngleReset: 'Reset',
    settingsPoseThicknessLabel: 'MediaPipe overlay thickness',
    settingsPoseThicknessHelp: 'Width (in pixels) of the skeleton lines and keypoint outlines drawn on top of the camera.',
    settingsPoseThicknessUnit: 'px',
    settingsRequireFullBodyLabel: 'Start only when the full body is visible',
    settingsRequireFullBodyHelp: 'The countdown only starts once the athlete\u2019s head, shoulders, hips and ankles are all visible in the camera frame.',
    awaitingBodyTitle: 'Waiting for athlete',
    awaitingBodyHint: 'Step fully into the frame to start the countdown.',
    cameraDistanceHint: 'Stand between 1.20 m and 1.50 m from the camera.',
    lastMinuteWarning: 'Last minute!',
    settingsCountFailedRepsLabel: 'Count failed repetitions',
    settingsCountFailedRepsHelp: 'When disabled, attempts that don\u2019t meet the validation criterion (first arm-fixed beep) are no longer counted as failed repetitions.',
    navProfile: 'Profile',
    profileMenuOpen: 'My account',
    profilePageTitle: 'My profile',
    profilePageSubtitle: 'Fill in your personal and physical information',
    profileSectionPersonal: 'Personal information',
    profileSectionPersonalHelp: 'Used to identify you and reach out.',
    profileSectionPhysical: 'Physical data',
    profileSectionPhysicalHelp: 'Used to personalize your training stats.',
    profileFirstName: 'First name',
    profileLastName: 'Last name',
    profileEmail: 'Email',
    profilePhone: 'Phone',
    profileBirthDate: 'Date of birth',
    profileAgeLabel: 'Age',
    profileGender: 'Gender',
    profileGenderUnspecified: 'Unspecified',
    profileGenderFemale: 'Female',
    profileGenderMale: 'Male',
    profileGenderOther: 'Other',
    profileHeight: 'Height',
    profileWeight: 'Weight',
    profileBodyFat: 'Body fat',
    profileBmi: 'BMI',
    profileSavedHint: 'Your data is stored locally in your browser.',
    profileSectionGoals: 'Training objectives',
    profileSectionGoalsHelp: 'Set your targets to track your progress.',
    profileWeeklySessionsTarget: 'Sessions / week',
    profileRepsPerSessionTarget: 'Reps / session',
    profileWeeklyRepsTarget: 'Reps / week',
    profileKettlebellWeight: 'Kettlebell weight',
    profileGoalTargetDate: 'Target date',
    profileGoalDescription: 'Personal goal',
    profileGoalDescriptionPlaceholder: 'e.g. hit 100 reps in under 5 minutes',
    profileGoalsSummary: 'Weekly summary',
    profileGoalsSessionsUnit: 'sessions',
    profileGoalsRepsUnit: 'reps',
    historyPageTitle: 'Session history',
    historyPageSubtitle: 'All your recorded sessions',
    historyTotalSessions: 'Sessions',
    historyTotalReps: 'Total reps',
    historyTotalTime: 'Total time',
    historyAvgRate: 'Avg rate',
    historyColDate: 'Date',
    historyColSide: 'Hand',
    historyColReps: 'Reps',
    historyColDuration: 'Duration',
    historyColRate: 'Rate',
    historyColActions: '',
    historyColFailed: 'Failed',
    historyColRpm: 'RPM min/avg/max',
    historyClearAll: 'Clear all',
    historyConfirmClear: 'Clear the entire history?',
    historyPagerAriaLabel: 'History pagination',
    historyPagerShowing: 'Showing',
    historyPagerOf: 'of',
    historyPagerPage: 'Page',
    historyPagerPrev: 'Previous',
    historyPagerNext: 'Next',
    historyDelete: 'Delete',
    historyEmptyTitle: 'No sessions recorded',
    historyEmptyHint: 'Start a live session to begin building your history.',
    historyModeLocal: 'Local',
    historyModeRemote: 'Remote',
    historyRemoteRefresh: 'Refresh',
    historyRemoteLoading: 'Loading from backend\u2026',
    historyRemoteError: 'Could not reach the backend',
    historyRemoteEmptyTitle: 'No remote sessions',
    historyRemoteEmptyHint: 'Sync your local sessions from the Sync tab to see them here.',
    historyRemoteReadOnly: 'Read-only',
    historyDetailsTitle: 'Session details',
    historyDetailsClose: 'Close',
    historyDetailsValidReps: 'Valid reps',
    historyDetailsFailedReps: 'Failed reps',
    historyDetailsDuration: 'Duration',
    historyDetailsAvgRate: 'Average rate',
    historyDetailsRpmStats: 'RPM min / avg / max',
    historyDetailsPerMinute: 'Reps per minute',
    historyDetailsPerMinuteEmpty: 'No per-minute breakdown is available for this session.',
    historyDetailsMinuteCol: 'Minute',
    historyDetailsRepsCol: 'Reps',
    historyDetailsCumulativeCol: 'Cumulative',
    historyDetailsShareCol: 'Share',
    historyDetailsMinuteAvg: 'Average / Total',
    historyDetailsEdit: 'Edit',
    historyDetailsEditTitle: 'Edit session',
    historyDetailsEditSave: 'Save',
    historyDetailsEditCancel: 'Cancel',
    historyDetailsEditKbCount: 'KB count',
    historyDetailsEditKbWeight: 'KB weight (kg)',
    historyDetailsEditRecalcNotice: 'Per-minute stats and average cadence will be recalculated automatically.',
    historyDetailsChartAvg: 'Average',
    historyDetailsChartZoom: 'Zoom',
    historyDetailsChartWide: 'Wide',
    historyDetailsChartCompact: 'Compact',
    historyDetailsPerMinuteTable: 'Per-minute breakdown',
    historyDetailsExport: 'Export as image',
    historyDetailsKettlebell: 'Kettlebell',
    historyDetailsKbCountOne: '1 KB',
    historyDetailsKbCountTwo: '2 KB',
    kgUnit: 'kg',
    historyDetailsExportError: 'Image export failed',
    comingSoon: 'Coming soon',
    testCamera: 'Test camera',
    testing: 'Testing…',
    cameraTestOk: 'Camera working',
    cameraTestFail: 'Camera access failed',
    cameraResolution: 'Resolution',
    cameraDevice: 'Device',
    failedReps: 'Failed',
    durationModeElapsed: 'Stopwatch',
    durationModeTimer: 'Timer',
    timerTotalLabel: 'Preset',
    timerCustomLabel: 'Custom',
    analyticsPageTitle: 'Advanced analytics',
    analyticsPageSubtitle: 'Trends, balance and progress',
    analyticsThisWeek: 'This week',
    analyticsLastWeek: 'Last week',
    analyticsTrend: 'Reps trend',
    analyticsTrendSubtitle: 'Last 14 sessions',
    analyticsBalance: 'Hand balance',
    analyticsBalanceSubtitle: 'Reps distribution',
    analyticsHeatmap: 'Activity map',
    analyticsHeatmapSubtitle: 'Last 12 weeks',
    analyticsStreak: 'Current streak',
    analyticsStreakUnit: 'days',
    analyticsBest: 'Best session',
    analyticsBestEmpty: 'No record yet',
    analyticsGoalRate: 'Goals reached',
    analyticsLeft: 'Left',
    analyticsRight: 'Right',
    analyticsAuto: 'Auto',
    analyticsEmptyTitle: 'No data yet',
    analyticsEmptyHint: 'Complete a few sessions to unlock your analytics.',
    weekdaysShort: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
    monthsShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    phases: {
      waiting:   'Waiting',
      backswing: 'Backswing',
      drive:     'Drive',
      overhead:  'Overhead',
      descent:   'Descent',
    },
    sides: { left: 'Left', right: 'Right', auto: 'Auto' },
    sideLetters: { left: 'L', right: 'R', auto: 'A' },
    remoteCamera: {
      toggleLabel: 'Remote camera',
      toggleHint: 'Use a phone or another device as the camera',
      enabledBadge: 'Remote',
      waitingTitle: 'Waiting for the remote camera',
      waitingDescription: 'Scan the QR code with your phone or open the link below to share its camera.',
      scanQr: 'Scan this QR code with your phone',
      orOpenLink: 'or open this link',
      copyLink: 'Copy link',
      copied: 'Copied!',
      cancel: 'Cancel',
      title: 'Remote camera',
      instructions: 'Allow camera access then tap "Connect" to send the feed to your live session.',
      connect: 'Connect',
      disconnect: 'Disconnect',
      flipCamera: 'Flip camera',
      front: 'front',
      back: 'rear',
      error: 'Connection error',
      cameraError: 'Camera error',
      backHome: 'Home',
      connectedTo: 'Session:',
      status: {
        idle: 'Idle',
        waiting: 'Waiting for a phone…',
        connecting: 'Connecting…',
        connected: 'Connected',
        error: 'Error',
      },
    },
  },
};
