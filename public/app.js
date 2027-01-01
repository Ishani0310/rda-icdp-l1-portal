(function () {
  const {
    DEFAULT_CONFIG,
    CONFIG_FIELDS,
    SECTIONS,
    getFieldRequirementDisplay,
    computeDerivedFields,
    evaluateFieldStatus,
    getValidityDateAlert,
    collectContractorValidityAlerts,
    buildComparisonMatrix,
    isFieldVisibleForContext,
    normalizeDateInput,
    formatDateDMY,
    toNum
  } = window.L1Schema;

  const state = {
    token: localStorage.getItem('l1_portal_token') || '',
    authRequired: true,
    setupRequired: false,
    user: null,
    profileDraftAvatar: '',
    editingPermUserId: null,
    dashboard: null,
    notifications: [],
    notifFilter: 'all',
    knownNotifIds: new Set(),
    notifTimer: null,
    messageThreads: [],
    activeMessageStaffId: null,
    activeMessages: [],
    activeThreadCalls: [],
    activePartnerTyping: false,
    callHistory: [],
    callHistoryFilter: 'all',
    messagesSubView: 'chats',
    unreadMessages: 0,
    adminUsers: [],
    userFilter: 'all',
    auditLogs: [],
    auditActionFilter: 'all',
    auditTypeFilter: 'all',
    contracts: [],
    activeContractId: null,
    activeContract: null,
    contractors: [],
    editingId: null,
    editingContractId: null,
    activeSectionIndex: 0,
    formData: createEmptyFormData(),
    summaryId: null,
    contractorDocs: [],
    contractorDocsContractorId: null,
    contractorDocCache: new Map(),
    compareSelectedIds: null,
    compareFilter: 'all',
    currentRouteMode: 'contracts',
    isDirty: false,
    knownCidaProfiles: [],
    matchedCidaProfile: null,
    duplicateInCurrentContract: null
  };

  const els = {
    landingScreen: document.getElementById('landing-screen'),
    landingBrandLink: document.getElementById('landing-brand-link'),
    landingInstallBtn: document.getElementById('landing-install-btn'),
    landingSigninBtn: document.getElementById('landing-signin-btn'),
    landingStartBtn: document.getElementById('landing-start-btn'),
    landingHeroCtaBtn: document.getElementById('landing-hero-cta-btn'),
    landingHeroRegisterBtn: document.getElementById('landing-hero-register-btn'),
    landingSecurityCtaBtn: document.getElementById('landing-security-cta-btn'),
    landingFooterSigninBtn: document.getElementById('landing-footer-signin-btn'),
    landingFooterRegisterBtn: document.getElementById('landing-footer-register-btn'),
    landingStorageBadge: document.getElementById('landing-storage-badge'),
    landingStatContracts: document.getElementById('landing-stat-contracts'),
    landingStatBidders: document.getElementById('landing-stat-bidders'),
    landingStatResponsive: document.getElementById('landing-stat-responsive'),
    landingStatDocs: document.getElementById('landing-stat-docs'),
    landingStatProfiles: document.getElementById('landing-stat-profiles'),
    authBackHomeBtn: document.getElementById('auth-back-home-btn'),
    loginScreen: document.getElementById('login-screen'),
    authSetupPanel: document.getElementById('auth-setup-panel'),
    authMainPanel: document.getElementById('auth-main-panel'),
    setupAdminForm: document.getElementById('setup-admin-form'),
    setupName: document.getElementById('setup-name'),
    setupEmail: document.getElementById('setup-email'),
    setupDesignation: document.getElementById('setup-designation'),
    setupPassword: document.getElementById('setup-password'),
    setupConfirmPassword: document.getElementById('setup-confirm-password'),
    setupError: document.getElementById('setup-error'),
    authTabLogin: document.getElementById('auth-tab-login'),
    authTabRegister: document.getElementById('auth-tab-register'),
    loginForm: document.getElementById('login-form'),
    loginEmail: document.getElementById('login-email'),
    loginPassword: document.getElementById('login-password'),
    loginForgotBtn: document.getElementById('login-forgot-btn'),
    loginNotice: document.getElementById('login-notice'),
    loginError: document.getElementById('login-error'),
    authApprovalWatch: document.getElementById('auth-approval-watch'),
    authApprovalWatchTitle: document.getElementById('auth-approval-watch-title'),
    authApprovalWatchSub: document.getElementById('auth-approval-watch-sub'),
    authEnableApprovalPushBtn: document.getElementById('auth-enable-approval-push-btn'),
    authDismissApprovalWatchBtn: document.getElementById('auth-dismiss-approval-watch-btn'),
    authForgotPanel: document.getElementById('auth-forgot-panel'),
    forgotBackBtn: document.getElementById('forgot-back-btn'),
    forgotError: document.getElementById('forgot-error'),
    forgotSuccess: document.getElementById('forgot-success'),
    forgotAskForm: document.getElementById('forgot-ask-form'),
    forgotAskEmail: document.getElementById('forgot-ask-email'),
    forgotAskNote: document.getElementById('forgot-ask-note'),
    forgotCodeForm: document.getElementById('forgot-code-form'),
    forgotCodeEmail: document.getElementById('forgot-code-email'),
    forgotCodeInput: document.getElementById('forgot-code-input'),
    forgotCodePassword: document.getElementById('forgot-code-password'),
    forgotCodeConfirm: document.getElementById('forgot-code-confirm'),
    forgotKeyForm: document.getElementById('forgot-key-form'),
    forgotKeyEmail: document.getElementById('forgot-key-email'),
    forgotKeyInput: document.getElementById('forgot-key-input'),
    forgotKeyPassword: document.getElementById('forgot-key-password'),
    forgotKeyConfirm: document.getElementById('forgot-key-confirm'),
    forgotRotatedKeyBox: document.getElementById('forgot-rotated-key-box'),
    forgotRotatedKeyValue: document.getElementById('forgot-rotated-key-value'),
    forgotCopyKeyBtn: document.getElementById('forgot-copy-key-btn'),
    forgotDownloadKeyBtn: document.getElementById('forgot-download-key-btn'),
    forgotGoLoginBtn: document.getElementById('forgot-go-login-btn'),
    registerForm: document.getElementById('register-form'),
    registerName: document.getElementById('register-name'),
    registerEmail: document.getElementById('register-email'),
    registerDesignation: document.getElementById('register-designation'),
    registerPassword: document.getElementById('register-password'),
    registerConfirmPassword: document.getElementById('register-confirm-password'),
    registerError: document.getElementById('register-error'),
    registerSuccess: document.getElementById('register-success'),
    appShell: document.getElementById('app-shell'),
    storagePill: document.getElementById('storage-status-pill'),
    toast: document.getElementById('toast'),

    headerSheetBadge: document.getElementById('header-sheet-badge'),
    headerContractNo: document.getElementById('header-contract-no'),
    headerProjectTitle: document.getElementById('header-project-title'),
    headerRoadTitle: document.getElementById('header-road-title'),

    leftSidebar: document.getElementById('left-sidebar'),
    sidebarBackdrop: document.getElementById('sidebar-backdrop'),
    sidebarOpenBtn: document.getElementById('sidebar-open-btn'),
    sidebarCloseBtn: document.getElementById('sidebar-close-btn'),
    sideActiveContractGroup: document.getElementById('side-active-contract-group'),
    sideActiveContractTag: document.getElementById('side-active-contract-tag'),
    sideQuickContractsGroup: document.getElementById('side-quick-contracts-group'),
    sideContractsList: document.getElementById('side-contracts-list'),
    sideAdminGroup: document.getElementById('side-admin-group'),
    navUsersBtn: document.getElementById('nav-users-btn'),
    navAuditBtn: document.getElementById('nav-audit-btn'),
    pendingUsersBadge: document.getElementById('pending-users-badge'),
    sideAuthGroup: document.getElementById('side-auth-group'),
    sideUserInfo: document.getElementById('side-user-info'),
    sideUserAvatar: document.getElementById('side-user-avatar'),
    sideUserName: document.getElementById('side-user-name'),
    sideUserMeta: document.getElementById('side-user-meta'),
    navInstallAppBtn: document.getElementById('nav-install-app-btn'),
    navLogoutBtn: document.getElementById('nav-logout-btn'),
    authInstallBanner: document.getElementById('auth-install-banner'),
    authInstallSub: document.getElementById('auth-install-sub'),
    authInstallBtn: document.getElementById('auth-install-btn'),

    navDashboardBtn: document.getElementById('nav-dashboard-btn'),
    navNotifBtn: document.getElementById('nav-notif-btn'),
    sideNotifBadge: document.getElementById('side-notif-badge'),
    navMessagesBtn: document.getElementById('nav-messages-btn'),
    navMessagesLabel: document.getElementById('nav-messages-label'),
    sideMsgBadge: document.getElementById('side-msg-badge'),
    headerNotifBtn: document.getElementById('header-notif-btn'),
    headerNotifBadge: document.getElementById('header-notif-badge'),
    dashMsgBtn: document.getElementById('dash-msg-btn'),
    dashMsgLabel: document.getElementById('dash-msg-label'),
    dashMsgBadge: document.getElementById('dash-msg-badge'),
    dashNotifBtn: document.getElementById('dash-notif-btn'),
    dashNotifBadge: document.getElementById('dash-notif-badge'),
    dashDeviceNotifBtn: document.getElementById('dash-device-notif-btn'),
    messagesDeviceNotifBtn: document.getElementById('messages-device-notif-btn'),
    notifBackdrop: document.getElementById('notif-backdrop'),
    notifDrawer: document.getElementById('notif-drawer'),
    notifRefreshBtn: document.getElementById('notif-refresh-btn'),
    notifCloseBtn: document.getElementById('notif-close-btn'),
    notifUnreadPill: document.getElementById('notif-unread-pill'),
    notifMarkAllBtn: document.getElementById('notif-mark-all-btn'),
    notifClearAllBtn: document.getElementById('notif-clear-all-btn'),
    notifList: document.getElementById('notif-list'),
    notifEmpty: document.getElementById('notif-empty'),
    signoutModal: document.getElementById('signout-modal'),
    signoutModalDesc: document.getElementById('signout-modal-desc'),
    signoutCancelBtn: document.getElementById('signout-cancel-btn'),
    signoutConfirmBtn: document.getElementById('signout-confirm-btn'),
    secretModal: document.getElementById('secret-modal'),
    secretModalEyebrow: document.getElementById('secret-modal-eyebrow'),
    secretModalTitle: document.getElementById('secret-modal-title'),
    secretModalDesc: document.getElementById('secret-modal-desc'),
    secretModalCode: document.getElementById('secret-modal-code'),
    secretModalExtra: document.getElementById('secret-modal-extra'),
    secretModalCopyBtn: document.getElementById('secret-modal-copy-btn'),
    secretModalDownloadBtn: document.getElementById('secret-modal-download-btn'),
    secretModalCloseBtn: document.getElementById('secret-modal-close-btn'),
    navContractsBtn: document.getElementById('nav-contracts-btn'),
    navListBtn: document.getElementById('nav-list-btn'),
    navCompareBtn: document.getElementById('nav-compare-btn'),
    navSettingsBtn: document.getElementById('nav-settings-btn'),
    navAddContractBtn: document.getElementById('nav-add-contract-btn'),
    navAddBtn: document.getElementById('nav-add-btn'),

    viewDashboard: document.getElementById('view-dashboard'),
    viewContracts: document.getElementById('view-contracts'),
    viewList: document.getElementById('view-list'),
    viewForm: document.getElementById('view-form'),
    viewSummary: document.getElementById('view-summary'),
    viewCompare: document.getElementById('view-compare'),
    viewSettings: document.getElementById('view-settings'),
    viewUsers: document.getElementById('view-users'),
    viewAudit: document.getElementById('view-audit'),
    viewProfile: document.getElementById('view-profile'),
    viewMessages: document.getElementById('view-messages'),

    messagesBackBtn: document.getElementById('messages-back-btn'),
    messagesRefreshBtn: document.getElementById('messages-refresh-btn'),
    messagesTabChats: document.getElementById('messages-tab-chats'),
    messagesTabCalls: document.getElementById('messages-tab-calls'),
    callHistoryCount: document.getElementById('call-history-count'),
    messagesPageTitle: document.getElementById('messages-page-title'),
    messagesPageSub: document.getElementById('messages-page-sub'),
    messagesShell: document.getElementById('messages-shell'),
    messagesCallHistoryPanel: document.getElementById('messages-call-history-panel'),
    callHistoryFilters: document.getElementById('call-history-filters'),
    callHistorySearch: document.getElementById('call-history-search'),
    callHistoryClearBtn: document.getElementById('call-history-clear-btn'),
    callHistorySummary: document.getElementById('call-history-summary'),
    callHistoryList: document.getElementById('call-history-list'),
    callHistoryEmpty: document.getElementById('call-history-empty'),
    messagesThreadsPane: document.getElementById('messages-threads-pane'),
    messagesSearch: document.getElementById('messages-search'),
    messagesThreadsList: document.getElementById('messages-threads-list'),
    messagesThreadsEmpty: document.getElementById('messages-threads-empty'),
    chatPartnerAvatar: document.getElementById('chat-partner-avatar'),
    chatOnlineDot: document.getElementById('chat-online-dot'),
    chatPartnerName: document.getElementById('chat-partner-name'),
    chatPartnerSub: document.getElementById('chat-partner-sub'),
    chatPermControls: document.getElementById('chat-perm-controls'),
    chatCallBtn: document.getElementById('chat-call-btn'),
    chatClearBtn: document.getElementById('chat-clear-btn'),
    chatMobileBackBtn: document.getElementById('chat-mobile-back-btn'),
    mobileBottomNav: document.getElementById('mobile-bottom-nav'),
    mobNavDashboard: document.getElementById('mob-nav-dashboard'),
    mobNavContracts: document.getElementById('mob-nav-contracts'),
    mobNavMessages: document.getElementById('mob-nav-messages'),
    mobNavProfile: document.getElementById('mob-nav-profile'),
    mobMsgBadge: document.getElementById('mob-msg-badge'),
    chatToggleMsgAdmin: document.getElementById('chat-toggle-msg-admin'),
    chatToggleMsgStaff: document.getElementById('chat-toggle-msg-staff'),
    chatOpenAllPermsBtn: document.getElementById('chat-open-all-perms-btn'),
    callOverlay: document.getElementById('call-overlay'),
    callPartnerAvatar: document.getElementById('call-partner-avatar'),
    callPartnerName: document.getElementById('call-partner-name'),
    callStatusText: document.getElementById('call-status-text'),
    callAcceptBtn: document.getElementById('call-accept-btn'),
    callDeclineBtn: document.getElementById('call-decline-btn'),
    callMuteBtn: document.getElementById('call-mute-btn'),
    callHangupBtn: document.getElementById('call-hangup-btn'),
    callRemoteAudio: document.getElementById('call-remote-audio'),
    chatThreadBody: document.getElementById('chat-thread-body'),
    chatEmpty: document.getElementById('chat-empty'),
    chatQuickChips: document.getElementById('chat-quick-chips'),
    chatReadonlyNotice: document.getElementById('chat-readonly-notice'),
    chatRecBar: document.getElementById('chat-rec-bar'),
    chatRecTimer: document.getElementById('chat-rec-timer'),
    chatRecCancelBtn: document.getElementById('chat-rec-cancel-btn'),
    chatRecSendBtn: document.getElementById('chat-rec-send-btn'),
    chatTypingIndicator: document.getElementById('chat-typing-indicator'),
    chatTypingText: document.getElementById('chat-typing-text'),
    chatAttachPreview: document.getElementById('chat-attach-preview'),
    chatForm: document.getElementById('chat-form'),
    chatFileInput: document.getElementById('chat-file-input'),
    chatAttachBtn: document.getElementById('chat-attach-btn'),
    chatMicBtn: document.getElementById('chat-mic-btn'),
    chatInput: document.getElementById('chat-input'),
    chatSendBtn: document.getElementById('chat-send-btn'),
    chatImageModal: document.getElementById('chat-image-modal'),
    chatImageModalTitle: document.getElementById('chat-image-modal-title'),
    chatImageModalDownload: document.getElementById('chat-image-modal-download'),
    chatImageModalClose: document.getElementById('chat-image-modal-close'),
    chatImageModalImg: document.getElementById('chat-image-modal-img'),

    profileBackBtn: document.getElementById('profile-back-btn'),
    profileAvatarPreview: document.getElementById('profile-avatar-preview'),
    profileCardName: document.getElementById('profile-card-name'),
    profileCardRole: document.getElementById('profile-card-role'),
    profileRoleBadge: document.getElementById('profile-role-badge'),
    profileStatusBadge: document.getElementById('profile-status-badge'),
    profilePhotoInput: document.getElementById('profile-photo-input'),
    profileUploadBtn: document.getElementById('profile-upload-btn'),
    profileRemovePhotoBtn: document.getElementById('profile-remove-photo-btn'),
    profileForm: document.getElementById('profile-form'),
    profileEnvNote: document.getElementById('profile-env-note'),
    profileName: document.getElementById('profile-name'),
    profileDesignation: document.getElementById('profile-designation'),
    profileEmail: document.getElementById('profile-email'),
    profileError: document.getElementById('profile-error'),
    profileSaveBtn: document.getElementById('profile-save-btn'),
    profileRecoveryPanel: document.getElementById('profile-recovery-panel'),
    profileSecurityPanel: document.getElementById('profile-security-panel'),
    passwordChangeForm: document.getElementById('password-change-form'),
    pwCurrent: document.getElementById('pw-current'),
    pwNew: document.getElementById('pw-new'),
    pwConfirm: document.getElementById('pw-confirm'),
    pwChangeError: document.getElementById('pw-change-error'),
    pwChangeSuccess: document.getElementById('pw-change-success'),
    pwChangeBtn: document.getElementById('pw-change-btn'),
    recoveryStatusPill: document.getElementById('recovery-status-pill'),
    recoveryGenerateForm: document.getElementById('recovery-generate-form'),
    recoveryCurrentPw: document.getElementById('recovery-current-pw'),
    recoveryGenerateBtn: document.getElementById('recovery-generate-btn'),
    recoveryGenerateError: document.getElementById('recovery-generate-error'),
    deviceNotifStatusPill: document.getElementById('device-notif-status-pill'),
    profileEnableNotifBtn: document.getElementById('profile-enable-notif-btn'),
    profileTestNotifBtn: document.getElementById('profile-test-notif-btn'),

    dashWelcomeTitle: document.getElementById('dash-welcome-title'),
    dashWelcomeSub: document.getElementById('dash-welcome-sub'),
    dashPendingUsersAlert: document.getElementById('dash-pending-users-alert'),
    dashPendingUsersCount: document.getElementById('dash-pending-users-count'),
    dashAllContractsBtn: document.getElementById('dash-all-contracts-btn'),
    dashNewContractBtn: document.getElementById('dash-new-contract-btn'),
    dashKpiContracts: document.getElementById('dash-kpi-contracts'),
    dashKpiSubmissions: document.getElementById('dash-kpi-submissions'),
    dashKpiResponsive: document.getElementById('dash-kpi-responsive'),
    dashKpiResponsiveRate: document.getElementById('dash-kpi-responsive-rate'),
    dashKpiProfiles: document.getElementById('dash-kpi-profiles'),
    dashContractsSearch: document.getElementById('dash-contracts-search'),
    dashContractsEmpty: document.getElementById('dash-contracts-empty'),
    dashContractsTableWrap: document.getElementById('dash-contracts-table-wrap'),
    dashContractsTbody: document.getElementById('dash-contracts-tbody'),
    dashBarResponsive: document.getElementById('dash-bar-responsive'),
    dashBarNonresponsive: document.getElementById('dash-bar-nonresponsive'),
    dashBarPending: document.getElementById('dash-bar-pending'),
    dashLegResponsive: document.getElementById('dash-leg-responsive'),
    dashLegNonresponsive: document.getElementById('dash-leg-nonresponsive'),
    dashLegPending: document.getElementById('dash-leg-pending'),
    dashPassBadge: document.getElementById('dash-pass-badge'),
    dashRecentEmpty: document.getElementById('dash-recent-empty'),
    dashRecentList: document.getElementById('dash-recent-list'),
    dashValidityAlertsPanel: document.getElementById('dash-validity-alerts-panel'),
    dashValidityAlertsCount: document.getElementById('dash-validity-alerts-count'),
    dashValidityAlertsList: document.getElementById('dash-validity-alerts-list'),

    usersBackBtn: document.getElementById('users-back-btn'),
    usersRefreshBtn: document.getElementById('users-refresh-btn'),
    usersCountAll: document.getElementById('users-count-all'),
    usersCountPending: document.getElementById('users-count-pending'),
    usersCountApproved: document.getElementById('users-count-approved'),
    usersCountRejected: document.getElementById('users-count-rejected'),
    usersTableWrap: document.getElementById('users-table-wrap'),
    usersTbody: document.getElementById('users-tbody'),
    usersEmpty: document.getElementById('users-empty'),
    auditBackBtn: document.getElementById('audit-back-btn'),
    auditRefreshBtn: document.getElementById('audit-refresh-btn'),
    auditSearchInput: document.getElementById('audit-search-input'),
    auditList: document.getElementById('audit-list'),
    auditEmpty: document.getElementById('audit-empty'),
    permModal: document.getElementById('perm-modal'),
    permModalTitle: document.getElementById('perm-modal-title'),
    permModalUser: document.getElementById('perm-modal-user'),
    permCloseBtn: document.getElementById('perm-close-btn'),
    permCancelBtn: document.getElementById('perm-cancel-btn'),
    permSaveBtn: document.getElementById('perm-save-btn'),
    permRead: document.getElementById('perm-read'),
    permCreate: document.getElementById('perm-create'),
    permEdit: document.getElementById('perm-edit'),
    permDelete: document.getElementById('perm-delete'),
    permMsgAdmin: document.getElementById('perm-msg-admin'),
    permMsgStaff: document.getElementById('perm-msg-staff'),

    contractSearchInput: document.getElementById('contract-search-input'),
    contractsNewBtn: document.getElementById('contracts-new-btn'),
    contractsEmpty: document.getElementById('contracts-empty'),
    contractsGrid: document.getElementById('contracts-grid'),

    openSettingsInlineBtn: document.getElementById('open-settings-inline-btn'),
    listCompareBtn: document.getElementById('list-compare-btn'),
    listAddContractorBtn: document.getElementById('list-add-contractor-btn'),
    statTotal: document.getElementById('stat-total'),
    statResponsive: document.getElementById('stat-responsive'),
    statEstimate: document.getElementById('stat-estimate'),
    statLowest: document.getElementById('stat-lowest'),
    searchInput: document.getElementById('search-input'),
    contractorsEmpty: document.getElementById('contractors-empty'),
    contractorsTableWrap: document.getElementById('contractors-table-wrap'),
    contractorsTbody: document.getElementById('contractors-tbody'),

    backToListBtn: document.getElementById('back-to-list-btn'),
    formPageTitle: document.getElementById('form-page-title'),
    saveTopBtn: document.getElementById('save-top-btn'),
    saveBottomBtn: document.getElementById('save-bottom-btn'),
    sectionNav: document.getElementById('section-nav'),
    activeSectionHeader: document.getElementById('active-section-header'),
    formValidityAlertBanner: document.getElementById('form-validity-alert-banner'),
    formFieldsContainer: document.getElementById('form-fields-container'),
    formDocsPanel: document.getElementById('form-docs-panel'),
    contractorForm: document.getElementById('contractor-form'),
    prevSectionBtn: document.getElementById('prev-section-btn'),
    nextSectionBtn: document.getElementById('next-section-btn'),

    summaryBackBtn: document.getElementById('summary-back-btn'),
    summaryEditBtn: document.getElementById('summary-edit-btn'),
    summaryPrintBtn: document.getElementById('summary-print-btn'),
    summaryTitle: document.getElementById('summary-title'),
    summaryDocsPanel: document.getElementById('summary-docs-panel'),
    summarySheet: document.getElementById('summary-sheet'),
    compareBackBtn: document.getElementById('compare-back-btn'),
    comparePrintBtn: document.getElementById('compare-print-btn'),
    compareSheet: document.getElementById('compare-sheet'),

    settingsBackBtn: document.getElementById('settings-back-btn'),
    settingsPageTitle: document.getElementById('settings-page-title'),
    settingsCancelBtn: document.getElementById('settings-cancel-btn'),
    settingsSaveTopBtn: document.getElementById('settings-save-top-btn'),
    settingsForm: document.getElementById('settings-form'),
    settingsFieldsContainer: document.getElementById('settings-fields-container')
  };

  function createEmptyFormData() {
    const obj = {
      qualification: 'Pending',
      comments: {},
      flags: {}
    };
    for (const sec of SECTIONS) {
      for (const f of sec.fields) {
        if (f.type !== 'computed' && !(f.key in obj)) {
          obj[f.key] = '';
        }
      }
    }
    return obj;
  }

  function formatNumber(val, decimals = 2) {
    const n = toNum(val);
    if (n === null) return '—';
    return n.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function formatLocalDateDMY(ts) {
    if (!ts) return '—';
    const d = ts instanceof Date ? ts : new Date(ts);
    if (Number.isNaN(d.getTime())) return '—';
    const day = String(d.getDate()).padStart(2, '0');
    const mon = String(d.getMonth() + 1).padStart(2, '0');
    const yr = d.getFullYear();
    return `${day}-${mon}-${yr}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  let toastTimer = null;
  function showToast(msg, isError = false) {
    els.toast.textContent = msg;
    els.toast.classList.remove('hidden', 'toast-error');
    if (isError) els.toast.classList.add('toast-error');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.add('hidden');
    }, 3200);
  }

  function resetWorkspaceDom() {
    [
      els.viewDashboard,
      els.viewContracts,
      els.viewList,
      els.viewForm,
      els.viewSummary,
      els.viewSettings,
      els.viewUsers,
      els.viewProfile,
      els.viewMessages
    ].forEach((sec) => {
      if (sec) sec.classList.add('hidden');
    });
    els.usersTbody.innerHTML = '';
    els.dashContractsTbody.innerHTML = '';
    els.dashRecentList.innerHTML = '';
    els.contractsGrid.innerHTML = '';
    els.contractorsTbody.innerHTML = '';
    els.summarySheet.innerHTML = '';
    els.notifList.innerHTML = '';
    els.messagesThreadsList.innerHTML = '';
    els.chatThreadBody.innerHTML = '';
    els.sideContractsList.innerHTML = '';
    els.sideActiveContractGroup.classList.add('hidden');
    els.sideQuickContractsGroup.classList.add('hidden');
  }

  async function api(url, options = {}) {
    const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    if (state.token) {
      headers.Authorization = `Bearer ${state.token}`;
    }
    const res = await fetch(url, Object.assign({ cache: 'no-store' }, options, { headers }));
    if (res.status === 401) {
      stopNotifPolling();
      closeNotifDrawer();
      resetWorkspaceDom();
      state.token = '';
      state.user = null;
      localStorage.removeItem('l1_portal_token');
      refreshAuthStatusAndShowLogin();
      throw new Error('Authentication required');
    }
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.error || 'Request failed');
    }
    return json;
  }

  function setForgotMode(forgotMode = 'ask-admin') {
    els.forgotError.classList.add('hidden');
    els.forgotSuccess.classList.add('hidden');
    els.forgotRotatedKeyBox.classList.add('hidden');
    document.querySelectorAll('[data-forgot-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.forgotMode === forgotMode);
    });
    els.forgotAskForm.classList.toggle('hidden', forgotMode !== 'ask-admin');
    els.forgotCodeForm.classList.toggle('hidden', forgotMode !== 'use-code');
    els.forgotKeyForm.classList.toggle('hidden', forgotMode !== 'recovery-key');
  }

  function setAuthMode(mode) {
    els.loginError.classList.add('hidden');
    els.registerError.classList.add('hidden');
    els.setupError.classList.add('hidden');
    els.forgotError.classList.add('hidden');
    if (mode !== 'register') {
      els.registerSuccess.classList.add('hidden');
    }

    if (mode === 'setup' || state.setupRequired) {
      els.authSetupPanel.classList.remove('hidden');
      els.authMainPanel.classList.add('hidden');
      els.authForgotPanel.classList.add('hidden');
      return;
    }

    els.authSetupPanel.classList.add('hidden');
    if (mode === 'forgot') {
      els.authMainPanel.classList.add('hidden');
      els.authForgotPanel.classList.remove('hidden');
      const prefill = els.loginEmail.value.trim();
      if (prefill) {
        if (!els.forgotAskEmail.value) els.forgotAskEmail.value = prefill;
        if (!els.forgotCodeEmail.value) els.forgotCodeEmail.value = prefill;
        if (!els.forgotKeyEmail.value) els.forgotKeyEmail.value = prefill;
      }
      setForgotMode('ask-admin');
      return;
    }

    els.authForgotPanel.classList.add('hidden');
    els.authMainPanel.classList.remove('hidden');
    const isRegister = mode === 'register';
    els.authTabLogin.classList.toggle('active', !isRegister);
    els.authTabLogin.setAttribute('aria-selected', String(!isRegister));
    els.authTabRegister.classList.toggle('active', isRegister);
    els.authTabRegister.setAttribute('aria-selected', String(isRegister));
    els.loginForm.classList.toggle('hidden', isRegister);
    els.registerForm.classList.toggle('hidden', !isRegister);
  }

  async function refreshAuthStatusAndShowLogin(mode) {
    try {
      const status = await fetch('/api/auth/status').then((r) => r.json());
      state.setupRequired = Boolean(status.setupRequired);
    } catch (_) {
      // keep current state.setupRequired on network hiccup
    }
    showLogin(mode);
  }

  function updateLandingLiveStats(stats, storageInfo) {
    const s = stats && typeof stats === 'object' ? stats : {};
    const fmtNum = (n) => {
      const val = Number(n);
      return Number.isFinite(val) ? val.toLocaleString('en-US') : '—';
    };
    if (els.landingStatContracts) els.landingStatContracts.textContent = fmtNum(s.contractsCount);
    if (els.landingStatBidders) els.landingStatBidders.textContent = fmtNum(s.contractorsCount);
    if (els.landingStatResponsive) els.landingStatResponsive.textContent = fmtNum(s.responsiveCount);
    if (els.landingStatProfiles) els.landingStatProfiles.textContent = fmtNum(s.profilesCount);
    if (els.landingStatDocs) {
      els.landingStatDocs.textContent = fmtNum(s.documentsCount);
    }
    if (els.landingStorageBadge) {
      const isMongo = storageInfo && storageInfo.mode === 'mongodb';
      els.landingStorageBadge.innerHTML = `<span class="landing-live-dot" aria-hidden="true"></span>${isMongo ? 'MongoDB Live' : 'Portal Live'}`;
    }
  }

  async function refreshAuthStatusAndShowLanding() {
    try {
      const health = await fetch('/api/health', { cache: 'no-store' }).then((r) => r.json());
      state.setupRequired = Boolean(health.setupRequired);
      updateStoragePill(health.storage);
      updateLandingLiveStats(health.publicStats, health.storage);
    } catch (_) {
      // keep current state.setupRequired on network hiccup
    }
    showLanding({ skipHistory: true });
  }

  function loadPendingApprovalInfo() {
    try {
      const raw = localStorage.getItem('l1_pending_approval');
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && parsed.userId && parsed.email && parsed.token) return parsed;
    } catch { }
    return null;
  }

  function savePendingApprovalInfo(info) {
    try {
      if (info && info.userId && info.email && info.token) {
        localStorage.setItem('l1_pending_approval', JSON.stringify(info));
      } else {
        localStorage.removeItem('l1_pending_approval');
      }
    } catch { }
  }

  let pendingApprovalTimer = null;
  let pendingPushBoundUserId = '';

  function stopPendingApprovalPolling() {
    if (pendingApprovalTimer) {
      clearInterval(pendingApprovalTimer);
      pendingApprovalTimer = null;
    }
  }

  function renderPendingApprovalWatch() {
    if (!els.authApprovalWatch) return;
    const pending = loadPendingApprovalInfo();
    if (!pending || state.token) {
      els.authApprovalWatch.classList.add('hidden');
      return;
    }
    els.authApprovalWatch.classList.remove('hidden');
    if (els.authApprovalWatchTitle) {
      els.authApprovalWatchTitle.textContent = `⏳ Waiting for Admin Approval (${pending.email})`;
    }
    const perm = getDeviceNotifPermission();
    const isPushBound = perm === 'granted' && pendingPushBoundUserId === pending.userId;
    if (els.authApprovalWatchSub) {
      if (isPushBound) {
        els.authApprovalWatchSub.textContent = '🔔 Device alert active! You will receive a notification as soon as Admin accepts your account (even if you close this tab).';
      } else if (perm === 'denied') {
        els.authApprovalWatchSub.textContent = 'Browser notifications are blocked. Allow Notifications in site settings or keep this page open for auto-check.';
      } else {
        els.authApprovalWatchSub.textContent = 'Turn on device alerts so your device notifies you the moment Admin approves your account.';
      }
    }
    if (els.authEnableApprovalPushBtn) {
      els.authEnableApprovalPushBtn.classList.toggle('hidden', isPushBound || perm === 'unsupported' || perm === 'denied');
    }
  }

  async function subscribePendingApprovalPush(pending, askPermission = false) {
    if (!pending || !pending.userId || !pending.email || !pending.token) return false;
    let perm = getDeviceNotifPermission();
    if (perm === 'unsupported') return false;
    if (askPermission && perm === 'default') {
      try {
        perm = await window.Notification.requestPermission();
      } catch {
        perm = getDeviceNotifPermission();
      }
    }
    if (perm !== 'granted') {
      renderPendingApprovalWatch();
      return false;
    }
    try {
      const readyReg = await getReadyServiceWorker(3000);
      if (!readyReg || !readyReg.pushManager || !pending.vapidPublicKey) {
        renderPendingApprovalWatch();
        return false;
      }
      let sub = await readyReg.pushManager.getSubscription();
      if (!sub) {
        sub = await readyReg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(pending.vapidPublicKey)
        });
      }
      if (!sub) return false;
      const jsonSub = sub.toJSON ? sub.toJSON() : JSON.parse(JSON.stringify(sub));
      const res = await fetch('/api/push/pending-subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: pending.userId,
          email: pending.email,
          token: pending.token,
          subscription: jsonSub
        })
      });
      if (res.ok) {
        pendingPushBoundUserId = pending.userId;
        renderPendingApprovalWatch();
        return true;
      }
    } catch { }
    renderPendingApprovalWatch();
    return false;
  }

  async function pollPendingApprovalStatus() {
    if (state.token) {
      stopPendingApprovalPolling();
      return;
    }
    const pending = loadPendingApprovalInfo();
    if (!pending) {
      stopPendingApprovalPolling();
      renderPendingApprovalWatch();
      return;
    }
    try {
      const url = `/api/auth/pending-status?userId=${encodeURIComponent(pending.userId)}&email=${encodeURIComponent(pending.email)}&token=${encodeURIComponent(pending.token)}`;
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data.status === 'approved') {
        stopPendingApprovalPolling();
        savePendingApprovalInfo(null);
        pendingPushBoundUserId = '';
        renderPendingApprovalWatch();
        setAuthMode('login');
        if (els.loginEmail && pending.email) {
          els.loginEmail.value = pending.email;
        }
        if (els.loginNotice) {
          els.loginNotice.textContent = `✅ Admin has approved your account (${pending.email})! You can log in now.`;
          els.loginNotice.classList.remove('hidden');
        }
        playMessageChime();
        sendDeviceNotification({
          title: '✅ Account Approved · RDA L1 Portal',
          body: `Admin has accepted your account (${pending.email}). You can log in now!`,
          tag: `account-approved-${pending.userId}`,
          requireInteraction: true,
          kind: 'account_approved'
        });
        showToast('Your account is approved! You can sign in now.');
      } else if (data.status === 'rejected' || data.status === 'deleted') {
        stopPendingApprovalPolling();
        savePendingApprovalInfo(null);
        pendingPushBoundUserId = '';
        renderPendingApprovalWatch();
        if (els.loginError) {
          els.loginError.textContent =
            data.status === 'rejected'
              ? 'Your account request was rejected by the Admin.'
              : 'Your pending account request is no longer active.';
          els.loginError.classList.remove('hidden');
        }
      }
    } catch { }
  }

  function startPendingApprovalPolling() {
    stopPendingApprovalPolling();
    const pending = loadPendingApprovalInfo();
    renderPendingApprovalWatch();
    if (!pending || state.token) return;
    if (getDeviceNotifPermission() === 'granted') {
      subscribePendingApprovalPush(pending, false);
    }
    pollPendingApprovalStatus();
    pendingApprovalTimer = setInterval(pollPendingApprovalStatus, 5000);
  }

  function syncLandingAuthLabels() {
    const setupMode = Boolean(state.setupRequired);
    if (els.landingStartBtn) {
      els.landingStartBtn.textContent = setupMode ? 'Setup Admin' : 'Create Account';
    }
    if (els.landingHeroCtaBtn) {
      els.landingHeroCtaBtn.textContent = setupMode ? 'Initial Admin Setup' : 'Sign In to Portal';
    }
    if (els.landingHeroRegisterBtn) {
      els.landingHeroRegisterBtn.classList.toggle('hidden', setupMode);
    }
  }

  function showLanding(options = {}) {
    stopPendingApprovalPolling();
    syncLandingAuthLabels();
    if (els.landingScreen) els.landingScreen.classList.remove('hidden');
    els.loginScreen.classList.add('hidden');
    els.appShell.classList.add('hidden');
    if (!options.skipHistory && window.location.hash) {
      window.history.pushState(null, '', window.location.pathname || '/');
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function showLogin(mode, options = {}) {
    const targetMode = mode || (state.setupRequired ? 'setup' : 'login');
    setAuthMode(targetMode);
    if (els.landingScreen) els.landingScreen.classList.add('hidden');
    els.loginScreen.classList.remove('hidden');
    els.appShell.classList.add('hidden');
    if (!options.skipHistory) {
      const targetHash = `#${targetMode}`;
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, '', targetHash);
      }
    }
    startPendingApprovalPolling();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function showApp() {
    stopPendingApprovalPolling();
    if (els.authApprovalWatch) els.authApprovalWatch.classList.add('hidden');
    if (els.landingScreen) els.landingScreen.classList.add('hidden');
    els.loginScreen.classList.add('hidden');
    els.appShell.classList.remove('hidden');
    updateUserUI();
  }

  function getUserInitials(name, email) {
    const src = String(name || email || 'U').trim();
    const parts = src.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return src.slice(0, 2).toUpperCase();
  }

  function buildAvatarInnerHtml(avatarUrl, name, email) {
    const clean = avatarUrl ? String(avatarUrl) : '';
    if (clean.startsWith('data:image/')) {
      return `<img src="${escapeHtml(clean)}" alt="" />`;
    }
    return escapeHtml(getUserInitials(name, email));
  }

  function findUserAvatar(userId) {
    const uid = String(userId || '');
    if (!uid) return '';
    if (state.user && String(state.user.id) === uid && state.user.avatarUrl) {
      return state.user.avatarUrl;
    }
    const thread = (state.messageThreads || []).find((t) => String(t.partnerId || t.staffId) === uid && t.avatarUrl);
    if (thread) return thread.avatarUrl;
    const admU = (state.adminUsers || []).find((u) => String(u.id) === uid && u.avatarUrl);
    if (admU) return admU.avatarUrl;
    return '';
  }

  function renderAvatarInto(el, userObj, fallbackName, fallbackEmail) {
    if (!el) return;
    const avatar = userObj && userObj.avatarUrl ? String(userObj.avatarUrl) : '';
    if (avatar && avatar.startsWith('data:image/')) {
      el.innerHTML = `<img src="${escapeHtml(avatar)}" alt="Profile photo" />`;
    } else {
      el.textContent = getUserInitials(
        (userObj && userObj.fullName) || fallbackName,
        (userObj && userObj.email) || fallbackEmail
      );
    }
  }

  function hasPermission(key) {
    if (!state.user) return false;
    if (state.user.role === 'admin') return true;
    const perms = state.user.permissions || {};
    return Boolean(perms[key]);
  }

  function syncPermissionControls() {
    const canRead = hasPermission('canRead');
    const canCreate = hasPermission('canCreate');
    const canEdit = hasPermission('canEdit');

    [els.navContractsBtn, els.dashAllContractsBtn, els.mobNavContracts, els.navCompareBtn, els.listCompareBtn].forEach((el) => {
      if (el) el.classList.toggle('hidden', !canRead);
    });
    [els.navAddContractBtn, els.dashNewContractBtn, els.contractsNewBtn].forEach((el) => {
      if (el) el.classList.toggle('hidden', !canCreate);
    });
    [els.navAddBtn, els.listAddContractorBtn].forEach((el) => {
      if (el) el.classList.toggle('hidden', !canCreate);
    });
    [els.navSettingsBtn, els.openSettingsInlineBtn, els.summaryEditBtn].forEach((el) => {
      if (el) el.classList.toggle('hidden', !canEdit);
    });
    [els.navMessagesBtn, els.dashMsgBtn].forEach((el) => {
      if (el) el.classList.remove('hidden');
    });
  }

  function updateUserUI() {
    const user = state.user;
    const isAdmin = Boolean(user && user.role === 'admin');
    els.sideAdminGroup.classList.toggle('hidden', !isAdmin);

    if (user) {
      els.sideUserInfo.classList.remove('hidden');
      els.sideUserName.textContent = user.fullName || user.email || 'User';
      const roleLabel = isAdmin ? 'Admin' : 'Staff';
      els.sideUserMeta.textContent = user.designation ? `${roleLabel} · ${user.designation}` : roleLabel;
      renderAvatarInto(els.sideUserAvatar, user);
    } else {
      els.sideUserInfo.classList.add('hidden');
    }

    syncPermissionControls();

    const msgLabel = 'Messages';
    if (els.navMessagesLabel) els.navMessagesLabel.textContent = msgLabel;
    if (els.dashMsgLabel) els.dashMsgLabel.textContent = msgLabel;

    const pendingCount = state.adminUsers.filter(
      (u) => u.status === 'pending' || (u.status === 'approved' && u.passwordResetStatus === 'pending')
    ).length;
    els.pendingUsersBadge.textContent = String(pendingCount);
    els.pendingUsersBadge.classList.toggle('hidden', !isAdmin || pendingCount === 0);
    if (typeof updateDeviceNotifUI === 'function') updateDeviceNotifUI();
  }

  function buildHash(viewName) {
    if (viewName === 'dashboard') return '#dashboard';
    if (viewName === 'contracts') return '#contracts';
    if (viewName === 'users') return '#users';
    if (viewName === 'audit') return '#audit';
    if (viewName === 'profile') return '#profile';
    if (viewName === 'messages') return '#messages';
    if (viewName === 'settings') {
      return state.editingContractId
        ? `#contract/${encodeURIComponent(state.editingContractId)}/settings`
        : '#contracts/new';
    }
    if (!state.activeContractId) return '#contracts';
    const cid = encodeURIComponent(state.activeContractId);
    if (viewName === 'summary' && state.summaryId) {
      return `#contract/${cid}/summary/${encodeURIComponent(state.summaryId)}`;
    }
    if (viewName === 'compare') {
      return `#contract/${cid}/compare`;
    }
    if (viewName === 'form') {
      const secNum = state.activeSectionIndex + 1;
      return state.editingId
        ? `#contract/${cid}/edit/${encodeURIComponent(state.editingId)}/section/${secNum}`
        : `#contract/${cid}/new/section/${secNum}`;
    }
    return `#contract/${cid}/list`;
  }

  function pushRoute(viewName, replace = false) {
    const hash = buildHash(viewName);
    if (replace) {
      window.history.replaceState(null, '', hash);
    } else if (window.location.hash !== hash) {
      window.history.pushState(null, '', hash);
    }
  }

  function openSidebar() {
    els.leftSidebar.classList.add('open');
    els.sidebarBackdrop.classList.remove('hidden');
    els.sidebarOpenBtn.setAttribute('aria-expanded', 'true');
  }

  function closeSidebar() {
    els.leftSidebar.classList.remove('open');
    els.sidebarBackdrop.classList.add('hidden');
    els.sidebarOpenBtn.setAttribute('aria-expanded', 'false');
  }

  function confirmDiscardIfDirty() {
    if (!state.isDirty) return true;
    const ok = window.confirm('You have unsaved changes. Leave without saving?');
    if (ok) state.isDirty = false;
    return ok;
  }

  function renderSidebar(viewName) {
    const inContract =
      Boolean(state.activeContractId) &&
      viewName !== 'dashboard' &&
      viewName !== 'contracts' &&
      viewName !== 'users' &&
      viewName !== 'audit' &&
      viewName !== 'profile' &&
      viewName !== 'messages' &&
      !(viewName === 'settings' && !state.editingContractId);
    els.sideActiveContractGroup.classList.toggle('hidden', !inContract);
    if (inContract && state.activeContract) {
      els.sideActiveContractTag.textContent = state.activeContract.contractNumber || '';
    }

    els.navDashboardBtn.classList.toggle('active', viewName === 'dashboard');
    els.navMessagesBtn.classList.toggle('active', viewName === 'messages');
    els.navContractsBtn.classList.toggle('active', viewName === 'contracts');
    els.navAddContractBtn.classList.toggle('active', viewName === 'settings' && !state.editingContractId);
    els.navListBtn.classList.toggle('active', viewName === 'list' || viewName === 'summary');
    if (els.navCompareBtn) els.navCompareBtn.classList.toggle('active', viewName === 'compare');
    els.navAddBtn.classList.toggle('active', viewName === 'form');
    els.navSettingsBtn.classList.toggle('active', viewName === 'settings' && Boolean(state.editingContractId));
    els.navUsersBtn.classList.toggle('active', viewName === 'users');
    if (els.navAuditBtn) els.navAuditBtn.classList.toggle('active', viewName === 'audit');
    els.sideUserInfo.classList.toggle('active', viewName === 'profile');

    if (els.mobNavDashboard) els.mobNavDashboard.classList.toggle('active', viewName === 'dashboard');
    if (els.mobNavContracts) {
      els.mobNavContracts.classList.toggle(
        'active',
        viewName === 'contracts' || viewName === 'list' || viewName === 'compare' || viewName === 'form' || viewName === 'summary' || viewName === 'settings'
      );
    }
    if (els.mobNavMessages) els.mobNavMessages.classList.toggle('active', viewName === 'messages');
    if (els.mobNavProfile) els.mobNavProfile.classList.toggle('active', viewName === 'profile');

    if (state.contracts.length > 0) {
      els.sideQuickContractsGroup.classList.remove('hidden');
      els.sideContractsList.innerHTML = state.contracts
        .map((c) => {
          const isActive = inContract && c.id === state.activeContractId;
          return `
            <button type="button" class="side-contract-link ${isActive ? 'active' : ''}" data-side-contract-id="${escapeHtml(c.id)}">
              <span class="side-contract-name">${escapeHtml(c.contractNumber)}</span>
              <span class="side-contract-count">${c.contractorCount || 0}</span>
            </button>
          `;
        })
        .join('');
    } else {
      els.sideQuickContractsGroup.classList.add('hidden');
      els.sideContractsList.innerHTML = '';
    }
  }

  function setMobileChatOpen(isOpen) {
    const open = Boolean(isOpen);
    if (els.messagesShell) els.messagesShell.classList.toggle('mobile-chat-open', open);
    if (els.appShell) els.appShell.classList.toggle('messages-chat-open', open);
  }

  function switchView(viewName, options = {}) {
    els.appShell.classList.toggle('dashboard-active', viewName === 'dashboard');
    els.appShell.classList.toggle('messages-active', viewName === 'messages');
    if (viewName !== 'messages') {
      setMobileChatOpen(false);
    }
    els.viewDashboard.classList.toggle('hidden', viewName !== 'dashboard');
    els.viewContracts.classList.toggle('hidden', viewName !== 'contracts');
    els.viewList.classList.toggle('hidden', viewName !== 'list');
    els.viewForm.classList.toggle('hidden', viewName !== 'form');
    els.viewSummary.classList.toggle('hidden', viewName !== 'summary');
    if (els.viewCompare) els.viewCompare.classList.toggle('hidden', viewName !== 'compare');
    els.viewSettings.classList.toggle('hidden', viewName !== 'settings');
    els.viewUsers.classList.toggle('hidden', viewName !== 'users');
    if (els.viewAudit) els.viewAudit.classList.toggle('hidden', viewName !== 'audit');
    els.viewProfile.classList.toggle('hidden', viewName !== 'profile');
    els.viewMessages.classList.toggle('hidden', viewName !== 'messages');

    if (viewName === 'dashboard') state.currentRouteMode = 'dashboard';
    else if (viewName === 'contracts') state.currentRouteMode = 'contracts';
    else if (viewName === 'users') state.currentRouteMode = 'users';
    else if (viewName === 'audit') state.currentRouteMode = 'audit';
    else if (viewName === 'profile') state.currentRouteMode = 'profile';
    else if (viewName === 'messages') state.currentRouteMode = 'messages';
    else if (viewName === 'list') state.currentRouteMode = `list:${state.activeContractId}`;
    else if (viewName === 'compare') state.currentRouteMode = `compare:${state.activeContractId}`;
    else if (viewName === 'settings') state.currentRouteMode = `settings:${state.editingContractId || 'new'}`;
    else if (viewName === 'summary') state.currentRouteMode = `summary:${state.activeContractId}:${state.summaryId || ''}`;

    renderHeader(viewName);
    renderSidebar(viewName);
    closeSidebar();

    if (!options.skipHistory) {
      pushRoute(viewName, Boolean(options.replace));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderHeader(viewName) {
    if (viewName === 'messages') {
      els.headerSheetBadge.textContent = 'TEAM MESSAGES';
      els.headerContractNo.textContent = 'Direct Chat';
      els.headerProjectTitle.textContent = 'Team Messages';
      els.headerRoadTitle.textContent = 'Chat directly with the Portal Admin or other Staff members.';
      return;
    }

    if (viewName === 'profile') {
      els.headerSheetBadge.textContent = 'ACCOUNT PROFILE';
      els.headerContractNo.textContent = state.user && state.user.role === 'admin' ? 'Admin' : 'Staff';
      els.headerProjectTitle.textContent = 'My Profile';
      els.headerRoadTitle.textContent = 'Update your name, email address, position, and profile photo.';
      return;
    }

    if (viewName === 'dashboard') {
      els.headerSheetBadge.textContent = 'RDA · ICDP PORTAL';
      els.headerContractNo.textContent = `${state.contracts.length} Contract${state.contracts.length === 1 ? '' : 's'}`;
      els.headerProjectTitle.textContent = 'Evaluation Dashboard';
      els.headerRoadTitle.textContent = 'Live overview of Contract Numbers, L1 responsiveness status, and recent contractor entries.';
      return;
    }

    if (viewName === 'users') {
      els.headerSheetBadge.textContent = 'ADMINISTRATION';
      els.headerContractNo.textContent = 'User Approvals';
      els.headerProjectTitle.textContent = 'User Account Approvals';
      els.headerRoadTitle.textContent = 'Review registered user accounts and approve or reject portal access.';
      return;
    }

    if (viewName === 'audit') {
      els.headerSheetBadge.textContent = 'ADMINISTRATION';
      els.headerContractNo.textContent = 'Audit Trail';
      els.headerProjectTitle.textContent = 'Edit & Delete Audit Trail';
      els.headerRoadTitle.textContent = 'Field-level change history (Old Value → New Value) across Contracts and Contractors.';
      return;
    }

    const inContract =
      Boolean(state.activeContract) &&
      viewName !== 'dashboard' &&
      viewName !== 'contracts' &&
      !(viewName === 'settings' && !state.editingContractId);
    if (!inContract) {
      els.headerSheetBadge.textContent = 'RESPONSIVENESS CHECK (L1)';
      els.headerContractNo.textContent = `${state.contracts.length} Contract${state.contracts.length === 1 ? '' : 's'}`;
      els.headerProjectTitle.textContent = 'L1 Responsiveness Check Portal';
      els.headerRoadTitle.textContent = 'Select a Contract Number below or create a new Contract Number to enter contractors separately.';
      return;
    }

    const cfg = state.activeContract;
    els.headerSheetBadge.textContent = cfg.sheetTitle || 'RESPONSIVENESS CHECK (L1)';
    els.headerContractNo.textContent = cfg.contractNumber || 'Contract';
    els.headerProjectTitle.textContent = cfg.project || cfg.contractNumber || 'Contract';
    els.headerRoadTitle.textContent = cfg.roadTitle || 'Click "Contract Settings" to update project description or L1 requirement benchmarks.';

    const estSubTotal1 = cfg.requirements && toNum(cfg.requirements.engineerEstimateSubTotal1);
    els.statEstimate.textContent = estSubTotal1 !== null ? `Rs. ${formatNumber(estSubTotal1)}` : 'Not Set';
  }

  function updateStoragePill(storage) {
    if (!storage) return;
    els.storagePill.textContent = storage.mode === 'mongodb' ? 'MongoDB Connected' : 'Local File Mode';
    els.storagePill.title = storage.connectionLabel || '';
  }

  async function loadContracts() {
    if (!hasPermission('canRead')) {
      state.contracts = [];
      renderContractsGrid();
      return;
    }
    const data = await api('/api/contracts');
    state.contracts = data.contracts || [];
    updateStoragePill(data.storage);
    renderContractsGrid();
  }

  async function loadContractWorkspace(contractId) {
    const data = await api(`/api/contracts/${encodeURIComponent(contractId)}/contractors`);
    state.activeContractId = contractId;
    state.activeContract = data.contract;
    state.contractors = data.contractors || [];
    state.compareSelectedIds = null;
    updateStoragePill(data.storage);
    renderContractorsList();
  }

  function renderContractsGrid() {
    const query = (els.contractSearchInput.value || '').trim().toLowerCase();
    const filtered = state.contracts.filter((c) => {
      if (!query) return true;
      return (
        String(c.contractNumber || '').toLowerCase().includes(query) ||
        String(c.project || '').toLowerCase().includes(query) ||
        String(c.roadTitle || '').toLowerCase().includes(query)
      );
    });

    if (filtered.length === 0) {
      els.contractsEmpty.classList.remove('hidden');
      els.contractsGrid.classList.add('hidden');
      els.contractsGrid.innerHTML = '';
      if (!hasPermission('canRead')) {
        els.contractsEmpty.innerHTML = `
          <h3>Read / View Access Restricted</h3>
          <p>Your account currently does not have <strong>Read / View</strong> permission. Contact the Admin to enable access.</p>
        `;
      } else if (state.contracts.length > 0 && query) {
        els.contractsEmpty.innerHTML = `
          <h3>No matching contracts found</h3>
          <p>No Contract Number or project matches "<strong>${escapeHtml(query)}</strong>".</p>
          <button type="button" class="btn btn-secondary" id="clear-contract-search-btn">Clear Search</button>
        `;
      } else {
        els.contractsEmpty.innerHTML = `
          <h3>No Contract Numbers added yet</h3>
          <p>Click <strong>+ Add New Contract</strong> to enter a Contract Number and start adding contractors.</p>
        `;
      }
      return;
    }

    els.contractsEmpty.classList.add('hidden');
    els.contractsGrid.classList.remove('hidden');

    els.contractsGrid.innerHTML = filtered
      .map((cfg) => {
        const total = cfg.contractorCount || 0;
        const resp = cfg.responsiveCount || 0;
        const editBtn = hasPermission('canEdit')
          ? `<button class="btn btn-sm btn-secondary" data-contract-action="settings" data-contract-id="${escapeHtml(cfg.id)}">Settings</button>`
          : '';
        const deleteBtn = hasPermission('canDelete')
          ? `<button class="btn btn-sm btn-danger" data-contract-action="delete" data-contract-id="${escapeHtml(cfg.id)}">Delete</button>`
          : '';
        return `
          <div class="contract-card">
            <div class="contract-card-top">
              <span class="contract-num-badge">${escapeHtml(cfg.contractNumber)}</span>
              <span class="pill pill-neutral">${total} Contractor${total === 1 ? '' : 's'}${total > 0 ? ` • ${resp} Responsive` : ''}</span>
            </div>
            <h3 class="contract-card-title">${escapeHtml(cfg.project || 'Untitled Project')}</h3>
            <p class="contract-card-desc">${escapeHtml(cfg.roadTitle || 'No description entered yet.')}</p>
            <div class="contract-card-actions">
              <button class="btn btn-sm btn-primary" data-contract-action="open" data-contract-id="${escapeHtml(cfg.id)}">Open Contractors</button>
              ${editBtn}
              ${deleteBtn}
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderContractorsList() {
    const query = (els.searchInput.value || '').trim().toLowerCase();
    const filtered = state.contractors.filter((c) => {
      if (!query) return true;
      return (
        String(c.bidderName || '').toLowerCase().includes(query) ||
        String(c.cidaRegNo || '').toLowerCase().includes(query) ||
        String(c.grade || '').toLowerCase().includes(query)
      );
    });

    const total = state.contractors.length;
    const responsiveCount = state.contractors.filter((c) => c.qualification === 'Responsive').length;
    const rankedBids = state.contractors
      .map((c) => toNum(c.subTotal1))
      .filter((n) => n !== null && n > 0)
      .sort((a, b) => a - b);

    els.statTotal.textContent = String(total);
    els.statResponsive.textContent = String(responsiveCount);
    els.statLowest.textContent = rankedBids.length ? `Rs. ${formatNumber(rankedBids[0])}` : '—';

    if (filtered.length === 0) {
      els.contractorsEmpty.classList.remove('hidden');
      els.contractorsTableWrap.classList.add('hidden');
      els.contractorsTbody.innerHTML = '';
      if (state.contractors.length > 0 && query) {
        els.contractorsEmpty.innerHTML = `
          <h3>No matching contractors found</h3>
          <p>No contractor matches "<strong>${escapeHtml(query)}</strong>".</p>
          <button type="button" class="btn btn-secondary" id="clear-contractor-search-btn">Clear Search</button>
        `;
      } else {
        els.contractorsEmpty.innerHTML = `
          <h3>No contractors entered for this Contract Number yet</h3>
          <p>Click <strong>+ Add Contractor</strong> to enter the first contractor.</p>
        `;
      }
      return;
    }

    els.contractorsEmpty.classList.add('hidden');
    els.contractorsTableWrap.classList.remove('hidden');

    const cfg = state.activeContract || DEFAULT_CONFIG;
    els.contractorsTbody.innerHTML = filtered
      .map((c) => {
        const qual = c.qualification || 'Pending';
        const qualClass =
          qual === 'Responsive' ? 'pill-pass' : qual === 'Non-Responsive' ? 'pill-fail' : 'pill-warn';
        const alerts = collectContractorValidityAlerts(c, cfg);
        const alertsHtml = alerts.length
          ? `<div class="list-validity-alerts">${alerts
              .map(
                (a) =>
                  `<span class="pill ${a.severity === 'fail' ? 'pill-fail' : 'pill-warn'}" title="${escapeHtml(a.message)}">⚠ ${escapeHtml(a.shortLabel)}: ${escapeHtml(a.shortBadge)}</span>`
              )
              .join('')}</div>`
          : '';

        const docCount = Number(c.documentCount || 0);
        const docBadgeHtml = docCount > 0
          ? `<div class="list-validity-alerts"><span class="pill pill-neutral">📎 ${docCount} Document${docCount === 1 ? '' : 's'}</span></div>`
          : '';

        return `
          <tr>
            <td data-label="Contractor Name">
              <strong>${escapeHtml(c.bidderName)}</strong>
              <div class="muted">${escapeHtml(c.address || '')}</div>
              ${docBadgeHtml}
              ${alertsHtml}
            </td>
            <td data-label="ICTAD / CIDA Reg No">${escapeHtml(c.cidaRegNo || '—')}</td>
            <td data-label="CIDA / Grade">${escapeHtml(c.grade || '—')}</td>
            <td data-label="Qualification"><span class="pill ${qualClass}">${escapeHtml(qual)}</span></td>
            <td data-label="Rank"><strong>${c.rank ? `#${c.rank}` : '—'}</strong></td>
            <td data-label="Actions">
              <div class="actions-cell">
                <button class="btn btn-sm btn-secondary" data-action="summary" data-id="${escapeHtml(c.id)}">Summary</button>
                ${hasPermission('canEdit') ? `<button class="btn btn-sm btn-primary" data-action="edit" data-id="${escapeHtml(c.id)}">Edit Form</button>` : ''}
                ${hasPermission('canDelete') ? `<button class="btn btn-sm btn-danger" data-action="delete" data-id="${escapeHtml(c.id)}">Delete</button>` : ''}
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  async function openContractList(contractId, options = {}) {
    await loadContractWorkspace(contractId);
    switchView('list', options);
  }

  async function loadKnownCidaProfiles() {
    try {
      const data = await api('/api/contractors/cida-profiles');
      state.knownCidaProfiles = data.profiles || [];
    } catch {
      state.knownCidaProfiles = [];
    }
  }

  async function lookupAndAutofillCida(rawCida, forceToast = false) {
    if (state.editingId) return;
    const clean = String(rawCida || '').trim();
    state.matchedCidaProfile = null;
    state.duplicateInCurrentContract = null;

    if (!clean) {
      updateCidaBannerInDom();
      return;
    }

    const existingHere = state.contractors.find(
      (c) => String(c.cidaRegNo || '').trim().toLowerCase() === clean.toLowerCase()
    );
    if (existingHere) {
      state.duplicateInCurrentContract = existingHere;
      state.activeSectionIndex = 0;
      renderForm();
      return;
    }

    try {
      const res = await api(`/api/contractors/lookup-cida?cida=${encodeURIComponent(clean)}`);
      if (!res.found || !res.profile) {
        updateCidaBannerInDom();
        if (forceToast) showToast(`No previous contractor found for "${clean}".`);
        return;
      }

      const fixed = res.profile.fixedFields || {};
      let filledCount = 0;
      for (const [k, v] of Object.entries(fixed)) {
        if (k === 'cidaRegNo') continue;
        const cur = state.formData[k];
        if ((cur === null || cur === undefined || String(cur).trim() === '') && v) {
          state.formData[k] = v;
          filledCount += 1;
        }
      }

      state.matchedCidaProfile = res.profile;
      const focusedKey = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.fieldKey;
      renderForm();
      if (focusedKey) {
        const refocused = els.formFieldsContainer.querySelector(`[data-field-key="${focusedKey}"]`);
        if (refocused) refocused.focus();
      }
      if (filledCount > 0 || forceToast) {
        showToast(`Auto-filled details for ${fixed.bidderName || clean}.`);
      }
    } catch (err) {
      if (forceToast) showToast(err.message, true);
    }
  }

  function buildDuplicateDetailsCard(ex) {
    return `
      <div class="existing-contractor-card">
        <div class="existing-card-head">
          <div class="existing-card-title-wrap">
            <span class="pill pill-warn">Already Entered in This Contract</span>
            <h3>${escapeHtml(ex.bidderName)}</h3>
            <p class="muted">You cannot add the same contractor twice under the same Contract Number. View or edit their existing details using the buttons below.</p>
          </div>
          <div class="existing-card-actions">
            <button type="button" class="btn btn-primary" id="open-existing-cida-btn" data-existing-id="${escapeHtml(ex.id)}">Edit Contractor Details</button>
            <button type="button" class="btn btn-secondary" id="summary-existing-cida-btn" data-existing-id="${escapeHtml(ex.id)}">View Full Summary</button>
            <button type="button" class="btn btn-secondary" id="reset-duplicate-cida-btn">Enter Different CIDA No.</button>
          </div>
        </div>
      </div>
    `;
  }

  function updateSaveButtonState() {
    const dup = state.duplicateInCurrentContract;
    const blocked = Boolean(dup);
    [els.saveTopBtn, els.saveBottomBtn].forEach((btn) => {
      if (!btn) return;
      btn.disabled = blocked;
      btn.classList.toggle('hidden', blocked && !state.editingId);
      btn.textContent = blocked ? 'Save Blocked (Duplicate CIDA)' : 'Save Contractor';
      btn.title = blocked
        ? `CIDA Reg No. "${dup.cidaRegNo}" already exists in this contract`
        : '';
    });
  }

  function updateCidaBannerInDom() {
    const slot = els.formFieldsContainer.querySelector('#cida-autofill-slot');
    if (slot) {
      slot.innerHTML = buildCidaBannerHtml();
    }
    updateSaveButtonState();
  }

  function buildCidaBannerHtml() {
    if (state.editingId) return '';
    if (state.duplicateInCurrentContract) {
      const ex = state.duplicateInCurrentContract;
      return `
        <div class="cida-banner cida-banner-warn">
          <div>
            <strong>Already in this contract:</strong> CIDA Reg No. <strong>${escapeHtml(ex.cidaRegNo)}</strong> (${escapeHtml(ex.bidderName)}) is already entered here.
          </div>
          <button type="button" class="btn btn-sm btn-secondary" id="open-existing-cida-btn" data-existing-id="${escapeHtml(ex.id)}">Open Existing Contractor</button>
        </div>
      `;
    }
    if (state.matchedCidaProfile) {
      const prof = state.matchedCidaProfile;
      const src = prof.sourceContractNumber ? ` (from Contract ${escapeHtml(prof.sourceContractNumber)})` : '';
      return `
        <div class="cida-banner cida-banner-success">
          <div>
            <strong>Existing Contractor Found${src}:</strong> Non-changing company details for <strong>${escapeHtml(prof.fixedFields.bidderName || prof.fixedFields.cidaRegNo)}</strong> were auto-filled. Tender-specific fields remain blank.
          </div>
        </div>
      `;
    }
    return '';
  }

  async function openNewForm() {
    if (!state.activeContractId) return;
    state.editingId = null;
    state.activeSectionIndex = 0;
    state.isDirty = false;
    state.matchedCidaProfile = null;
    state.duplicateInCurrentContract = null;
    state.formData = createEmptyFormData();
    state.currentRouteMode = `new:${state.activeContractId}`;
    els.formPageTitle.textContent = 'Add New Contractor';
    state.contractorDocs = [];
    state.contractorDocsContractorId = null;
    renderContractorDocsPanels();
    renderForm();
    switchView('form');
    await loadKnownCidaProfiles();
    if (!els.viewForm.classList.contains('hidden')) {
      renderCidaDatalist();
    }
  }

  function renderCidaDatalist() {
    const dl = document.getElementById('known-cida-list');
    if (!dl) return;
    const existingSet = new Set(
      state.contractors.map((c) => String(c.cidaRegNo || '').trim().toLowerCase())
    );
    dl.innerHTML = state.knownCidaProfiles
      .filter((p) => !existingSet.has(String(p.cidaRegNo || '').trim().toLowerCase()))
      .map((p) => `<option value="${escapeHtml(p.cidaRegNo)}">${escapeHtml(p.bidderName)}</option>`)
      .join('');
  }

  function openEditForm(id) {
    const found = state.contractors.find((c) => c.id === id);
    if (!found) return;
    state.editingId = id;
    state.activeSectionIndex = 0;
    state.isDirty = false;
    state.matchedCidaProfile = null;
    state.duplicateInCurrentContract = null;
    const copy = createEmptyFormData();
    Object.assign(copy, found);
    copy.comments = Object.assign({}, found.comments || {});
    copy.flags = Object.assign({}, found.flags || {});
    state.formData = copy;
    state.currentRouteMode = `edit:${state.activeContractId}:${id}`;
    els.formPageTitle.textContent = `Edit: ${found.bidderName}`;
    renderForm();
    switchView('form');
    loadContractorDocuments(state.activeContractId, id);
  }

  function renderSectionNav() {
    const cfg = state.activeContract || DEFAULT_CONFIG;
    els.sectionNav.innerHTML = SECTIONS.map((sec, idx) => {
      const editableFields = sec.fields.filter(
        (f) => f.type !== 'computed' && isFieldVisibleForContext(f, state.formData, cfg)
      );
      const filled = editableFields.filter((f) => {
        const v = state.formData[f.key];
        return v !== null && v !== undefined && String(v).trim() !== '';
      }).length;
      const activeClass = idx === state.activeSectionIndex ? 'active' : '';
      return `
        <button type="button" class="section-nav-btn ${activeClass}" data-section-idx="${idx}">
          <span>${escapeHtml(sec.title)}</span>
          <span class="section-count">${filled}/${editableFields.length}</span>
        </button>
      `;
    }).join('');
  }

  function renderForm() {
    renderSectionNav();
    const activeTab = els.sectionNav.querySelector('.section-nav-btn.active');
    if (activeTab && window.innerWidth <= 960) {
      activeTab.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    }
    const sec = SECTIONS[state.activeSectionIndex];
    const cfg = state.activeContract || DEFAULT_CONFIG;
    const computed = computeDerivedFields(state.formData, cfg);

    els.activeSectionHeader.innerHTML = `
      <h3>${escapeHtml(sec.title)}</h3>
      <p>${escapeHtml(sec.subtitle)}</p>
    `;

    const dupMode = !state.editingId && Boolean(state.duplicateInCurrentContract);
    const sidebarEl = els.sectionNav.closest('.section-sidebar');
    const formLayoutEl = els.sectionNav.closest('.form-layout');
    if (sidebarEl) sidebarEl.classList.toggle('hidden', dupMode);
    if (formLayoutEl) formLayoutEl.classList.toggle('single-col', dupMode);

    els.prevSectionBtn.disabled = false;
    els.prevSectionBtn.textContent =
      dupMode || state.activeSectionIndex === 0 ? '← Back to Contractors List' : '← Previous Section';
    const isLastSection = state.activeSectionIndex === SECTIONS.length - 1;
    els.nextSectionBtn.disabled = isLastSection || dupMode;
    els.nextSectionBtn.classList.toggle('hidden', isLastSection || dupMode);

    const parts = [];
    for (const field of sec.fields) {
      if (dupMode && field.key !== 'cidaRegNo') {
        continue;
      }
      if (!dupMode && !isFieldVisibleForContext(field, state.formData, cfg)) {
        continue;
      }
      if (field.groupTitle) {
        parts.push(`<div class="group-divider">${escapeHtml(field.groupTitle)}</div>`);
      }

      const rawVal = field.type === 'computed' ? computed[field.key] : state.formData[field.key];
      const status = evaluateFieldStatus(field, rawVal, cfg);
      const dateAlert = field.type === 'date' ? getValidityDateAlert(field, rawVal, cfg) : null;
      const reqDisplay = getFieldRequirementDisplay(field, cfg);
      const commentText = (state.formData.comments && state.formData.comments[field.key]) || '';
      const flagVal = (state.formData.flags && state.formData.flags[field.key]) || 'normal';

      const cardClasses = ['field-card'];
      if (field.type === 'computed') cardClasses.push('computed-card');
      if (flagVal === 'highlight') cardClasses.push('flag-highlight');
      if (flagVal === 'issue') cardClasses.push('flag-issue');
      if (dateAlert) cardClasses.push(dateAlert.severity === 'fail' ? 'card-date-fail' : 'card-date-warn');

      let statusPill = '';
      if (dateAlert) {
        statusPill = `<span class="pill ${dateAlert.severity === 'fail' ? 'pill-fail' : 'pill-warn'}">${escapeHtml(dateAlert.shortBadge)}</span>`;
      } else if (status === 'pass') statusPill = '<span class="pill pill-pass">Meets Req</span>';
      else if (status === 'fail') statusPill = '<span class="pill pill-fail">Below Req</span>';
      else if (status === 'warn') statusPill = '<span class="pill pill-warn">Check</span>';

      let inputHtml = '';
      if (field.type === 'computed') {
        let displayVal = field.key === 'rank' ? 'Calculated on save' : '—';
        if (rawVal !== null && rawVal !== undefined) {
          if (field.isInteger) displayVal = `#${rawVal}`;
          else if (field.isPercent) displayVal = `${formatNumber(rawVal)}%`;
          else displayVal = `${formatNumber(rawVal)}${field.unit ? ` ${field.unit}` : ''}`;
        } else if (field.key === 'rank' && state.editingId) {
          const saved = state.contractors.find((c) => c.id === state.editingId);
          if (saved && saved.rank) displayVal = `#${saved.rank}`;
        }
        inputHtml = `
          <div class="computed-box" data-computed-key="${escapeHtml(field.key)}">${escapeHtml(displayVal)}</div>
        `;
      } else if (field.type === 'select') {
        const opts = [''].concat(field.options || []);
        inputHtml = `
          <select class="field-control" data-field-key="${escapeHtml(field.key)}">
            ${opts
            .map((opt) => {
              const selected = String(rawVal ?? '') === opt ? 'selected' : '';
              const label = opt === '' ? '— Select —' : opt;
              return `<option value="${escapeHtml(opt)}" ${selected}>${escapeHtml(label)}</option>`;
            })
            .join('')}
          </select>
        `;
      } else if (field.type === 'textarea') {
        inputHtml = `
          <textarea class="field-control" data-field-key="${escapeHtml(field.key)}">${escapeHtml(rawVal ?? '')}</textarea>
        `;
      } else if (field.type === 'integer') {
        const valAttr = rawVal !== null && rawVal !== undefined && rawVal !== '' ? String(rawVal) : '';
        inputHtml = `
          <input type="number" min="1" step="1" class="field-control" data-field-key="${escapeHtml(field.key)}" value="${escapeHtml(valAttr)}" placeholder="Enter whole number (e.g. 1, 2, 3)" ${field.required ? 'required' : ''} />
        `;
      } else if (field.type === 'number') {
        const valAttr = rawVal !== null && rawVal !== undefined && rawVal !== '' ? String(rawVal) : '';
        inputHtml = `
          <input type="number" step="any" class="field-control" data-field-key="${escapeHtml(field.key)}" value="${escapeHtml(valAttr)}" placeholder="Enter number${field.unit ? ` (${escapeHtml(field.unit)})` : ''}" />
        `;
      } else if (field.type === 'date') {
        const dateVal = normalizeDateInput(rawVal);
        const dmyVal = formatDateDMY(rawVal);
        inputHtml = `
          <input type="text" class="field-control date-control" data-field-key="${escapeHtml(field.key)}" data-date-field="1" value="${escapeHtml(dmyVal)}" placeholder="DD-MM-YYYY" autocomplete="off" ${field.required ? 'required' : ''} />
          <label class="btn btn-sm btn-secondary date-picker-wrap" title="Pick date from calendar">📅<input type="date" class="date-native-overlay" data-date-picker-for="${escapeHtml(field.key)}" value="${escapeHtml(dateVal)}" tabindex="-1" /></label>
          <button type="button" class="btn btn-sm btn-secondary date-clear-btn" data-clear-date-key="${escapeHtml(field.key)}" title="Clear date">Clear</button>
        `;
      } else if (field.key === 'cidaRegNo' && !state.editingId) {
        inputHtml = `
          <input type="text" class="field-control" data-field-key="cidaRegNo" list="known-cida-list" value="${escapeHtml(rawVal ?? '')}" placeholder="Enter or pick CIDA Reg No. to auto-fill saved company details" required />
          <datalist id="known-cida-list"></datalist>
          <button type="button" class="btn btn-secondary" id="cida-lookup-btn">Auto-Fill</button>
        `;
      } else {
        inputHtml = `
          <input type="text" class="field-control" data-field-key="${escapeHtml(field.key)}" value="${escapeHtml(rawVal ?? '')}" ${field.required ? 'required' : ''} />
        `;
      }

      const cidaSlotHtml =
        field.key === 'cidaRegNo' && !state.editingId && !dupMode
          ? `<div id="cida-autofill-slot">${buildCidaBannerHtml()}</div>`
          : '';

      const previewHtml =
        field.type === 'number'
          ? `<div class="formatted-preview" data-preview-for="${escapeHtml(field.key)}">${toNum(rawVal) !== null ? `Formatted: ${formatNumber(rawVal)} ${escapeHtml(field.unit || '')}` : ''
          }</div>`
          : field.type === 'date'
            ? `<div class="formatted-preview" data-preview-for="${escapeHtml(field.key)}">${
                rawVal && !normalizeDateInput(rawVal)
                  ? `Previous value: "${escapeHtml(String(rawVal))}" — enter DD-MM-YYYY or pick from calendar.`
                  : formatDateDMY(rawVal)
                    ? `Format (DD-MM-YYYY): ${escapeHtml(formatDateDMY(rawVal))}`
                    : 'Format: DD-MM-YYYY (e.g. 21-12-2026)'
              }</div>`
            : field.formulaText
              ? `<div class="formatted-preview">Formula: ${escapeHtml(field.formulaText)}</div>`
              : field.hint
                ? `<div class="formatted-preview">${escapeHtml(field.hint)}</div>`
                : '';

      const extrasHtml =
        field.type === 'computed' || dupMode
          ? ''
          : `
            <div class="field-extras">
              <input type="text" class="comment-input" data-comment-key="${escapeHtml(field.key)}" value="${escapeHtml(commentText)}" placeholder="Optional comment / note..." />
              <select class="flag-select" data-flag-key="${escapeHtml(field.key)}" title="Highlight status">
                <option value="normal" ${flagVal === 'normal' ? 'selected' : ''}>Normal</option>
                <option value="highlight" ${flagVal === 'highlight' ? 'selected' : ''}>Yellow Highlight</option>
                <option value="issue" ${flagVal === 'issue' ? 'selected' : ''}>Red Flag / Issue</option>
              </select>
            </div>
          `;

      parts.push(`
        <div class="${cardClasses.join(' ')}" data-card-key="${escapeHtml(field.key)}">
          <div class="field-head">
            <div class="field-label-wrap">
              <span class="row-tag">Row ${field.row}</span>
              <span class="field-label">${escapeHtml(field.label)}</span>
              ${field.required ? '<span class="pill pill-warn">Required</span>' : ''}
            </div>
            <div class="field-label-wrap">
              ${reqDisplay ? `<span class="req-badge">Req: ${escapeHtml(reqDisplay)}</span>` : ''}
              <span data-status-for="${escapeHtml(field.key)}">${statusPill}</span>
            </div>
          </div>
          <div class="field-input-row">
            ${inputHtml}
          </div>
          ${cidaSlotHtml}
          ${previewHtml}
          ${
            field.type === 'date'
              ? `<div class="date-alert-banner ${dateAlert ? `sev-${dateAlert.severity}` : 'hidden'}" data-date-alert-for="${escapeHtml(field.key)}">${dateAlert ? `⚠ ${escapeHtml(dateAlert.message)}` : ''}</div>`
              : ''
          }
          ${extrasHtml}
        </div>
      `);
    }

    if (dupMode) {
      parts.push(buildDuplicateDetailsCard(state.duplicateInCurrentContract));
    }

    els.formFieldsContainer.innerHTML = parts.join('');
    if (!state.editingId) {
      renderCidaDatalist();
    }
    renderFormValidityBanner(dupMode);
    updateSaveButtonState();
  }

  function renderFormValidityBanner(dupMode = false) {
    if (!els.formValidityAlertBanner) return;
    if (dupMode) {
      els.formValidityAlertBanner.classList.add('hidden');
      els.formValidityAlertBanner.innerHTML = '';
      return;
    }
    const cfg = state.activeContract || DEFAULT_CONFIG;
    const alerts = collectContractorValidityAlerts(state.formData, cfg);
    if (!alerts.length) {
      els.formValidityAlertBanner.classList.add('hidden');
      els.formValidityAlertBanner.classList.remove('has-fail');
      els.formValidityAlertBanner.innerHTML = '';
      return;
    }
    const hasFail = alerts.some((a) => a.severity === 'fail');
    els.formValidityAlertBanner.classList.remove('hidden');
    els.formValidityAlertBanner.classList.toggle('has-fail', hasFail);
    els.formValidityAlertBanner.innerHTML = `
      <div class="form-validity-head">⚠ Bid Validity / Security Expiry Alert (${alerts.length})</div>
      <div class="form-validity-list">
        ${alerts
          .map(
            (a) => `
              <div class="form-validity-row">
                <span>• ${escapeHtml(a.message)}</span>
                ${
                  state.activeSectionIndex !== a.sectionIndex
                    ? `<button type="button" class="btn btn-sm btn-secondary form-validity-jump-btn" data-jump-section="${a.sectionIndex}">Go to Section ${a.sectionIndex + 1}</button>`
                    : ''
                }
              </div>
            `
          )
          .join('')}
      </div>
    `;
  }

  function refreshLiveCalculations() {
    const cfg = state.activeContract || DEFAULT_CONFIG;
    const computed = computeDerivedFields(state.formData, cfg);
    const sec = SECTIONS[state.activeSectionIndex];

    for (const field of sec.fields) {
      const val = field.type === 'computed' ? computed[field.key] : state.formData[field.key];
      const status = evaluateFieldStatus(field, val, cfg);
      const dateAlert = field.type === 'date' ? getValidityDateAlert(field, val, cfg) : null;
      const statusEl = els.formFieldsContainer.querySelector(`[data-status-for="${field.key}"]`);
      if (statusEl) {
        if (dateAlert) {
          statusEl.innerHTML = `<span class="pill ${dateAlert.severity === 'fail' ? 'pill-fail' : 'pill-warn'}">${escapeHtml(dateAlert.shortBadge)}</span>`;
        } else if (status === 'pass') statusEl.innerHTML = '<span class="pill pill-pass">Meets Req</span>';
        else if (status === 'fail') statusEl.innerHTML = '<span class="pill pill-fail">Below Req</span>';
        else if (status === 'warn') statusEl.innerHTML = '<span class="pill pill-warn">Check</span>';
        else statusEl.innerHTML = '';
      }

      if (field.type === 'date') {
        const cardEl = els.formFieldsContainer.querySelector(`[data-card-key="${field.key}"]`);
        if (cardEl) {
          cardEl.classList.toggle('card-date-fail', Boolean(dateAlert && dateAlert.severity === 'fail'));
          cardEl.classList.toggle('card-date-warn', Boolean(dateAlert && dateAlert.severity === 'warn'));
        }
        const alertEl = els.formFieldsContainer.querySelector(`[data-date-alert-for="${field.key}"]`);
        if (alertEl) {
          if (dateAlert) {
            alertEl.textContent = `⚠ ${dateAlert.message}`;
            alertEl.className = `date-alert-banner sev-${dateAlert.severity}`;
          } else {
            alertEl.textContent = '';
            alertEl.className = 'date-alert-banner hidden';
          }
        }
      }

      if (field.type === 'number') {
        const prev = els.formFieldsContainer.querySelector(`[data-preview-for="${field.key}"]`);
        if (prev) {
          prev.textContent = toNum(val) !== null ? `Formatted: ${formatNumber(val)} ${field.unit || ''}` : '';
        }
      }

      if (field.type === 'date') {
        const prev = els.formFieldsContainer.querySelector(`[data-preview-for="${field.key}"]`);
        if (prev) {
          const dmy = formatDateDMY(val);
          if (dmy) {
            prev.textContent = `Format (DD-MM-YYYY): ${dmy}`;
          } else if (val && String(val).trim()) {
            prev.textContent = 'Enter valid DD-MM-YYYY (e.g. 21-12-2026) or pick from calendar.';
          } else {
            prev.textContent = 'Format: DD-MM-YYYY (e.g. 21-12-2026)';
          }
        }
      }

      if (field.type === 'computed') {
        const box = els.formFieldsContainer.querySelector(`[data-computed-key="${field.key}"]`);
        if (box) {
          let displayVal = '—';
          if (val !== null && val !== undefined) {
            if (field.isInteger) displayVal = String(val);
            else if (field.isPercent) displayVal = `${formatNumber(val)}%`;
            else displayVal = `${formatNumber(val)}${field.unit ? ` ${field.unit}` : ''}`;
          }
          box.textContent = displayVal;
        }
      }
    }

    renderSectionNav();
    renderFormValidityBanner();
  }

  async function saveCurrentForm() {
    if (!state.activeContractId) return;

    if (!state.formData.cidaRegNo || !String(state.formData.cidaRegNo).trim()) {
      state.activeSectionIndex = 0;
      renderForm();
      pushRoute('form');
      showToast('Please enter the ICTAD / CIDA Reg No. first.', true);
      const cidaInput = els.formFieldsContainer.querySelector('[data-field-key="cidaRegNo"]');
      if (cidaInput) cidaInput.focus();
      return;
    }

    const cleanCida = String(state.formData.cidaRegNo).trim().toLowerCase();
    const dupInContract = state.contractors.find(
      (c) =>
        c.id !== state.editingId &&
        String(c.cidaRegNo || '').trim().toLowerCase() === cleanCida
    );
    if (dupInContract) {
      state.duplicateInCurrentContract = dupInContract;
      state.activeSectionIndex = 0;
      renderForm();
      pushRoute('form');
      showToast(`ICTAD / CIDA Reg No. "${state.formData.cidaRegNo.trim()}" already exists in this contract.`, true);
      const cidaInput = els.formFieldsContainer.querySelector('[data-field-key="cidaRegNo"]');
      if (cidaInput) cidaInput.focus();
      return;
    }

    if (!state.formData.bidderName || !String(state.formData.bidderName).trim()) {
      state.activeSectionIndex = 0;
      renderForm();
      pushRoute('form');
      showToast('Please enter the Bidder / Contractor Name.', true);
      const nameInput = els.formFieldsContainer.querySelector('[data-field-key="bidderName"]');
      if (nameInput) nameInput.focus();
      return;
    }

    try {
      const cfg = state.activeContract || DEFAULT_CONFIG;
      const savedAlerts = collectContractorValidityAlerts(state.formData, cfg);
      const baseUrl = `/api/contracts/${encodeURIComponent(state.activeContractId)}/contractors`;
      if (state.editingId) {
        await api(`${baseUrl}/${encodeURIComponent(state.editingId)}`, {
          method: 'PUT',
          body: JSON.stringify(state.formData)
        });
        showToast(
          savedAlerts.length
            ? `Contractor updated — ⚠ ${savedAlerts.length} validity/expiry alert(s) detected.`
            : 'Contractor updated successfully.'
        );
      } else {
        await api(baseUrl, {
          method: 'POST',
          body: JSON.stringify(state.formData)
        });
        showToast(
          savedAlerts.length
            ? `Contractor saved — ⚠ ${savedAlerts.length} validity/expiry alert(s) detected.`
            : 'New contractor saved successfully.'
        );
      }
      state.isDirty = false;
      await loadContracts();
      await loadContractWorkspace(state.activeContractId);
      await loadNotifications(true);
      switchView('list');
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function openSummary(id, options = {}) {
    const c = state.contractors.find((item) => item.id === id);
    if (!c) return;
    state.summaryId = id;
    els.summaryTitle.textContent = `L1 Summary: ${c.bidderName}`;
    if (els.summaryEditBtn) {
      els.summaryEditBtn.classList.toggle('hidden', !hasPermission('canEdit'));
    }

    const cfg = state.activeContract || DEFAULT_CONFIG;
    const sectionsHtml = SECTIONS.map((sec) => {
      const rows = sec.fields
        .filter((f) => isFieldVisibleForContext(f, c, cfg))
        .map((f) => {
          const val = c[f.key];
          let display = '—';
          if (val !== null && val !== undefined && val !== '') {
            if (f.type === 'number' || (f.type === 'computed' && !f.isInteger)) {
              display = f.isPercent ? `${formatNumber(val)}%` : formatNumber(val);
            } else if (f.type === 'date') {
              display = formatDateDMY(val) || String(val);
            } else {
              display = String(val);
            }
          }
          const reqDisplay = getFieldRequirementDisplay(f, cfg);
          const comment = c.comments && c.comments[f.key] ? `<div class="muted">Note: ${escapeHtml(c.comments[f.key])}</div>` : '';
          const flag = c.flags && c.flags[f.key];
          const flagBadge =
            flag === 'issue'
              ? '<span class="pill pill-fail" style="margin-left:6px;">Issue</span>'
              : flag === 'highlight'
                ? '<span class="pill pill-warn" style="margin-left:6px;">Highlighted</span>'
                : '';
          const status = evaluateFieldStatus(f, val, cfg);
          const dateAlert = f.type === 'date' ? getValidityDateAlert(f, val, cfg) : null;
          const dateAlertHtml = dateAlert
            ? `<div class="muted" style="color:${dateAlert.severity === 'fail' ? '#b91c1c' : '#b45309'};font-weight:600;">⚠ ${escapeHtml(dateAlert.message)}</div>`
            : '';
          const badge = dateAlert
            ? `<span class="pill ${dateAlert.severity === 'fail' ? 'pill-fail' : 'pill-warn'}">${escapeHtml(dateAlert.shortBadge)}</span>`
            : status === 'pass'
              ? '<span class="pill pill-pass">Pass</span>'
              : status === 'fail'
                ? '<span class="pill pill-fail">Fail</span>'
                : status === 'warn'
                  ? '<span class="pill pill-warn">Check</span>'
                  : '';

          return `
            <tr>
              <td data-label="L1 Row">Row ${f.row}</td>
              <td data-label="Criterion">${escapeHtml(f.label)}</td>
              <td data-label="Requirement">${escapeHtml(reqDisplay || '—')}</td>
              <td data-label="Entered Value"><strong>${escapeHtml(display)}</strong>${flagBadge}${dateAlertHtml}${comment}</td>
              <td data-label="Status">${badge || '—'}</td>
            </tr>
          `;
        })
        .join('');

      return `
        <div class="summary-section-title">${escapeHtml(sec.title)}</div>
        <div class="table-wrap">
          <table class="summary-table">
            <thead>
              <tr>
                <th style="width:70px;">L1 Row</th>
                <th style="width:40%;">Criterion</th>
                <th style="width:20%;">Requirement</th>
                <th>Entered Value</th>
                <th style="width:85px;">Status</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `;
    }).join('');

    const summaryAlerts = collectContractorValidityAlerts(c, cfg);
    const summaryAlertsHtml = summaryAlerts.length
      ? `
        <div class="summary-validity-box ${summaryAlerts.some((a) => a.severity === 'fail') ? 'has-fail' : ''}">
          <div class="summary-validity-title">⚠ Bid Validity / Security Expiry Alerts (${summaryAlerts.length})</div>
          ${summaryAlerts.map((a) => `<div class="summary-validity-item">• ${escapeHtml(a.message)}</div>`).join('')}
        </div>
      `
      : '';

    els.summarySheet.innerHTML = `
      <div class="summary-header-box">
        <h3>${escapeHtml(cfg.project || 'L1 Evaluation Summary')}</h3>
        <div class="muted">${escapeHtml(cfg.roadTitle || '')}</div>
        <div style="margin-top:6px;"><strong>Contract No:</strong> ${escapeHtml(cfg.contractNumber || '—')}</div>
      </div>

      <div class="summary-meta-grid">
        <div><span class="muted">ICTAD / CIDA Reg No.</span><br><strong>${escapeHtml(c.cidaRegNo || '—')}</strong></div>
        <div><span class="muted">Contractor Name</span><br><strong>${escapeHtml(c.bidderName)}</strong></div>
        <div><span class="muted">Qualification</span><br><strong>${escapeHtml(c.qualification || 'Pending')}</strong></div>
        <div><span class="muted">Sub Total 1 (Rs)</span><br><strong>${formatNumber(c.subTotal1)}</strong></div>
        <div><span class="muted">Rank</span><br><strong>${c.rank ? `#${c.rank}` : '—'}</strong></div>
      </div>

      ${summaryAlertsHtml}

      ${sectionsHtml}
    `;

    switchView('summary', options);
    loadContractorDocuments(state.activeContractId, id);
  }

  const DOC_CATEGORIES = [
    'CIDA Certificate',
    'Bid Security',
    'Audited Financial Reports',
    'Form of Bid / POA',
    'Priced BOQ',
    'Other'
  ];

  function buildDocsPanelMarkup(prefix, contractorId) {
    if (!contractorId) {
      return `
        <div class="docs-panel-head">
          <div>
            <h3>📎 Supporting Documents &amp; PDFs</h3>
            <p class="muted">Save this contractor first to upload Bid Security, CIDA Certificate, Audited Financial Reports, or other PDFs/photos.</p>
          </div>
        </div>
      `;
    }

    const docs = state.contractorDocs || [];
    const canUpload = hasPermission('canCreate') || hasPermission('canEdit');
    const canDelete = hasPermission('canDelete');

    const uploadHtml = canUpload
      ? `
        <div class="docs-upload-bar no-print">
          <select id="${prefix}-doc-cat" aria-label="Document category">
            ${DOC_CATEGORIES.map((cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`).join('')}
          </select>
          <input id="${prefix}-doc-note" type="text" maxlength="200" placeholder="Optional note (e.g. BG #1234, FY 2025)..." />
          <input id="${prefix}-doc-file" type="file" accept="application/pdf,image/png,image/jpeg,image/webp,image/gif" class="hidden" />
          <button type="button" class="btn btn-sm btn-primary" data-doc-pick="${prefix}">📎 Upload PDF / Photo</button>
        </div>
      `
      : '';

    const listHtml =
      docs.length === 0
        ? '<p class="muted" style="margin:4px 0 0;">No supporting documents uploaded for this contractor yet.</p>'
        : `
          <div class="docs-list">
            ${docs
              .map((d) => {
                const isPdf = d.mimeType === 'application/pdf';
                const sizeStr = formatBytesHuman(d.fileSize);
                const byLabel = (d.uploadedBy && (d.uploadedBy.fullName || d.uploadedBy.email)) || 'User';
                const dateStr = formatCallDateTime(d.createdAt);
                const ocr = d.ocrAnalysis;
                let ocrHtml = '';
                if (ocr) {
                  const sum = ocr.summary || {};
                  const methodLabel =
                    ocr.method === 'pdf-text'
                      ? 'PDF Text Scan'
                      : ocr.method === 'pdf-ocr'
                        ? 'Scanned PDF OCR'
                        : ocr.method === 'image-ocr'
                          ? 'Photo OCR'
                          : 'OCR Scan';
                  const comps = Array.isArray(ocr.comparisons) ? ocr.comparisons : [];
                  const rowsHtml = comps
                    .map((row) => {
                      let pillCls = 'pill-neutral';
                      if (row.status === 'match') pillCls = 'pill-pass';
                      else if (row.status === 'mismatch' || row.status === 'below_req') pillCls = 'pill-fail';
                      else if (row.status === 'form_empty') pillCls = 'pill-warn';
                      const fillBtnHtml =
                        canUpload && row.canFill
                          ? `<button type="button" class="btn btn-sm btn-secondary" data-ocr-fill-doc="${escapeHtml(d.id)}" data-ocr-fill-key="${escapeHtml(row.fieldKey)}">Fill to Form</button>`
                          : '—';
                      return `
                        <tr>
                          <td>${row.row ? `<span class="compare-row-tag">Row ${row.row}</span>` : ''}${escapeHtml(row.label)}</td>
                          <td><strong>${escapeHtml(row.docDisplay)}</strong></td>
                          <td>${escapeHtml(row.formDisplay)}</td>
                          <td>${escapeHtml(row.reqDisplay)}</td>
                          <td><span class="pill ${pillCls}" title="${escapeHtml(row.message)}">${escapeHtml(row.statusLabel)}</span></td>
                          <td class="no-print">${fillBtnHtml}</td>
                        </tr>
                      `;
                    })
                    .join('');

                  ocrHtml = `
                    <div class="doc-ocr-box">
                      <div class="doc-ocr-head">
                        <div class="doc-ocr-pills">
                          <span class="pill pill-neutral">🔎 ${escapeHtml(methodLabel)}</span>
                          ${sum.matches ? `<span class="pill pill-pass">✅ ${sum.matches} Match</span>` : ''}
                          ${sum.mismatches ? `<span class="pill pill-fail">❌ ${sum.mismatches} Mismatch</span>` : ''}
                          ${sum.warnings ? `<span class="pill pill-fail">⚠ ${sum.warnings} Below Req / Expiry</span>` : ''}
                          ${sum.fillable ? `<span class="pill pill-warn">💡 ${sum.fillable} Fillable</span>` : ''}
                        </div>
                        <div class="doc-item-actions no-print">
                          <button type="button" class="btn btn-sm btn-secondary" data-doc-recompare="${escapeHtml(d.id)}">↻ Re-Compare</button>
                          ${ocr.rawTextSnippet ? `<button type="button" class="btn btn-sm btn-secondary" data-doc-toggle-raw="${escapeHtml(d.id)}">📝 OCR Text</button>` : ''}
                        </div>
                      </div>
                      ${
                        comps.length > 0
                          ? `
                            <div class="doc-ocr-table-wrap">
                              <table class="doc-ocr-table">
                                <thead>
                                  <tr>
                                    <th>Field</th>
                                    <th>Document (OCR)</th>
                                    <th>Form Value</th>
                                    <th>Requirement</th>
                                    <th>Comparison</th>
                                    <th class="no-print">Action</th>
                                  </tr>
                                </thead>
                                <tbody>${rowsHtml}</tbody>
                              </table>
                            </div>
                          `
                          : `<div class="muted" style="font-size:0.78rem;">${ocr.error ? `OCR note: ${escapeHtml(ocr.error)}` : 'No matching L1 numbers/dates were auto-detected from this scan. Open "OCR Text" to inspect raw read text.'}</div>`
                      }
                      ${ocr.rawTextSnippet ? `<pre class="doc-ocr-raw hidden" data-ocr-raw-for="${escapeHtml(d.id)}">${escapeHtml(ocr.rawTextSnippet)}</pre>` : ''}
                    </div>
                  `;
                }

                return `
                  <div class="doc-item-card-wrap">
                    <div class="doc-item-card">
                      <div class="doc-item-left">
                        <span class="doc-item-icon ${isPdf ? 'is-pdf' : ''}" aria-hidden="true">${isPdf ? '📄' : '📷'}</span>
                        <div class="doc-item-meta">
                          <div class="doc-item-title-row">
                            <span class="pill pill-neutral">${escapeHtml(d.category)}</span>
                            <span class="doc-item-name">${escapeHtml(d.fileName)}</span>
                          </div>
                          <div class="doc-item-sub">
                            ${sizeStr ? `${escapeHtml(sizeStr)} · ` : ''}Uploaded by ${escapeHtml(byLabel)}${dateStr !== '—' ? ` on ${escapeHtml(dateStr)}` : ''}${d.note ? ` · Note: ${escapeHtml(d.note)}` : ''}
                          </div>
                        </div>
                      </div>
                      <div class="doc-item-actions no-print">
                        <button type="button" class="btn btn-sm btn-secondary" data-doc-view="${escapeHtml(d.id)}">${isPdf ? '👁 View PDF' : '👁 Preview'}</button>
                        <button type="button" class="btn btn-sm btn-secondary" data-doc-download="${escapeHtml(d.id)}">⬇ Download</button>
                        ${canDelete ? `<button type="button" class="btn btn-sm btn-danger" data-doc-delete="${escapeHtml(d.id)}">Delete</button>` : ''}
                      </div>
                    </div>
                    ${ocrHtml}
                  </div>
                `;
              })
              .join('')}
          </div>
        `;

    return `
      <div class="docs-panel-head">
        <div>
          <h3>📎 Supporting Documents &amp; OCR Auto-Check (${docs.length})</h3>
          <p class="muted">Upload Bid Security, CIDA Certificate, Audited Financial Reports, or BOQ (PDF / Photo up to 5 MB) — OCR automatically reads &amp; compares against the Contractor Form and Contract Requirements.</p>
        </div>
      </div>
      ${uploadHtml}
      ${listHtml}
    `;
  }

  function renderContractorDocsPanels() {
    if (els.formDocsPanel) {
      if (!els.viewForm.classList.contains('hidden')) {
        els.formDocsPanel.classList.remove('hidden');
        els.formDocsPanel.innerHTML = buildDocsPanelMarkup('form', state.editingId);
      } else {
        els.formDocsPanel.classList.add('hidden');
      }
    }
    if (els.summaryDocsPanel) {
      if (!els.viewSummary.classList.contains('hidden') && state.summaryId) {
        els.summaryDocsPanel.classList.remove('hidden');
        els.summaryDocsPanel.innerHTML = buildDocsPanelMarkup('summary', state.summaryId);
      } else {
        els.summaryDocsPanel.classList.add('hidden');
      }
    }
  }

  async function loadContractorDocuments(contractId, contractorId) {
    if (!contractId || !contractorId) {
      state.contractorDocs = [];
      state.contractorDocsContractorId = null;
      renderContractorDocsPanels();
      return;
    }
    state.contractorDocsContractorId = contractorId;
    renderContractorDocsPanels();
    try {
      const res = await api(
        `/api/contracts/${encodeURIComponent(contractId)}/contractors/${encodeURIComponent(contractorId)}/documents`
      );
      if (state.contractorDocsContractorId === contractorId) {
        state.contractorDocs = res.documents || [];
        renderContractorDocsPanels();
      }
    } catch {
      if (state.contractorDocsContractorId === contractorId) {
        state.contractorDocs = [];
        renderContractorDocsPanels();
      }
    }
  }

  async function fetchFullContractorDocument(contractId, contractorId, docId) {
    const cacheKey = `${contractId}:${contractorId}:${docId}`;
    if (state.contractorDocCache.has(cacheKey)) {
      return state.contractorDocCache.get(cacheKey);
    }
    const res = await api(
      `/api/contracts/${encodeURIComponent(contractId)}/contractors/${encodeURIComponent(contractorId)}/documents/${encodeURIComponent(docId)}`
    );
    if (res && res.document) {
      state.contractorDocCache.set(cacheKey, res.document);
      return res.document;
    }
    return null;
  }

  async function handleContractorDocUpload(prefix, file, contractorId) {
    if (!file || !state.activeContractId || !contractorId) return;
    const type = String(file.type || '').toLowerCase();
    const isPdf = type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
    const isAllowedImg = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'].includes(type);
    if (!isPdf && !isAllowedImg) {
      showToast('Only PDF, PNG, JPG, WEBP, or GIF files are supported.', true);
      return;
    }
    const catEl = document.getElementById(`${prefix}-doc-cat`);
    const noteEl = document.getElementById(`${prefix}-doc-note`);
    const category = catEl ? catEl.value : 'Other';
    const note = noteEl ? noteEl.value.trim() : '';

    try {
      let fileData = '';
      let fileSize = file.size;
      if (isPdf) {
        if (file.size > 5 * 1024 * 1024) {
          showToast('PDF file is too large (maximum 5 MB).', true);
          return;
        }
        fileData = await blobToDataUrl(file);
      } else if (type !== 'image/gif' && file.size > 1.5 * 1024 * 1024) {
        fileData = await compressImageToDataUrl(file, 1800, 0.85);
        fileSize = Math.round((fileData.length * 3) / 4);
      } else {
        if (file.size > 5 * 1024 * 1024) {
          showToast('Photo is too large (maximum 5 MB).', true);
          return;
        }
        fileData = await blobToDataUrl(file);
      }
      if (fileData.length > 7200000) {
        showToast('File exceeds 5 MB upload limit after encoding.', true);
        return;
      }
      showToast('Uploading & scanning document with OCR...');
      const res = await api(
        `/api/contracts/${encodeURIComponent(state.activeContractId)}/contractors/${encodeURIComponent(contractorId)}/documents`,
        {
          method: 'POST',
          body: JSON.stringify({
            category,
            fileName: file.name || (isPdf ? 'document.pdf' : 'photo.jpg'),
            fileSize,
            fileData,
            note
          })
        }
      );
      if (res && res.document) {
        state.contractorDocs.unshift(res.document);
        const item = state.contractors.find((c) => c.id === contractorId);
        if (item) {
          item.documentCount = (Number(item.documentCount || 0) + 1);
          renderContractorsList();
        }
        renderContractorDocsPanels();
        const sum = res.document.ocrAnalysis && res.document.ocrAnalysis.summary;
        if (sum && sum.totalFound > 0) {
          showToast(
            `OCR checked ${sum.totalFound} field(s): ${sum.matches || 0} match, ${sum.mismatches || 0} mismatch, ${sum.warnings || 0} alert(s).`
          );
        } else {
          showToast(`Uploaded "${res.document.fileName}" successfully.`);
        }
      }
    } catch (err) {
      showToast(err.message || 'Could not upload document.', true);
    }
  }

  async function handleDocsPanelClick(e, contractorId) {
    if (!contractorId || !state.activeContractId) return;
    const pickBtn = e.target.closest('button[data-doc-pick]');
    if (pickBtn) {
      const prefix = pickBtn.dataset.docPick;
      const input = document.getElementById(`${prefix}-doc-file`);
      if (input) input.click();
      return;
    }

    const viewBtn = e.target.closest('button[data-doc-view]');
    if (viewBtn) {
      const docId = viewBtn.dataset.docView;
      try {
        viewBtn.disabled = true;
        const fullDoc = await fetchFullContractorDocument(state.activeContractId, contractorId, docId);
        if (!fullDoc || !fullDoc.fileData) return;
        if (fullDoc.mimeType === 'application/pdf') {
          const blob = dataUrlToBlob(fullDoc.fileData);
          if (blob) {
            const url = URL.createObjectURL(blob);
            window.open(url, '_blank', 'noopener');
            setTimeout(() => URL.revokeObjectURL(url), 60000);
          }
        } else if (els.chatImageModal && els.chatImageModalImg) {
          els.chatImageModalImg.src = fullDoc.fileData;
          if (els.chatImageModalTitle) els.chatImageModalTitle.textContent = `${fullDoc.category}: ${fullDoc.fileName}`;
          if (els.chatImageModalDownload) {
            els.chatImageModalDownload.href = fullDoc.fileData;
            els.chatImageModalDownload.download = fullDoc.fileName || 'photo.jpg';
          }
          els.chatImageModal.classList.remove('hidden');
        }
      } catch (err) {
        showToast(err.message || 'Could not open document.', true);
      } finally {
        viewBtn.disabled = false;
      }
      return;
    }

    const dlBtn = e.target.closest('button[data-doc-download]');
    if (dlBtn) {
      const docId = dlBtn.dataset.docDownload;
      try {
        dlBtn.disabled = true;
        const fullDoc = await fetchFullContractorDocument(state.activeContractId, contractorId, docId);
        if (!fullDoc || !fullDoc.fileData) return;
        const a = document.createElement('a');
        a.href = fullDoc.fileData;
        a.download = fullDoc.fileName || 'document';
        document.body.appendChild(a);
        a.click();
        a.remove();
      } catch (err) {
        showToast(err.message || 'Could not download document.', true);
      } finally {
        dlBtn.disabled = false;
      }
      return;
    }

    const delBtn = e.target.closest('button[data-doc-delete]');
    if (delBtn) {
      const docId = delBtn.dataset.docDelete;
      if (!window.confirm('Delete this supporting document?')) return;
      try {
        delBtn.disabled = true;
        await api(
          `/api/contracts/${encodeURIComponent(state.activeContractId)}/contractors/${encodeURIComponent(contractorId)}/documents/${encodeURIComponent(docId)}`,
          { method: 'DELETE' }
        );
        state.contractorDocs = (state.contractorDocs || []).filter((d) => d.id !== docId);
        state.contractorDocCache.delete(`${state.activeContractId}:${contractorId}:${docId}`);
        const item = state.contractors.find((c) => c.id === contractorId);
        if (item) {
          item.documentCount = Math.max(0, Number(item.documentCount || 0) - 1);
          renderContractorsList();
        }
        renderContractorDocsPanels();
        showToast('Document deleted.');
      } catch (err) {
        delBtn.disabled = false;
        showToast(err.message || 'Could not delete document.', true);
      }
      return;
    }

    const rawToggleBtn = e.target.closest('button[data-doc-toggle-raw]');
    if (rawToggleBtn) {
      const docId = rawToggleBtn.dataset.docToggleRaw;
      const panel = rawToggleBtn.closest('.doc-ocr-box');
      const pre = panel ? panel.querySelector(`[data-ocr-raw-for="${docId}"]`) : null;
      if (pre) pre.classList.toggle('hidden');
      return;
    }

    const recompBtn = e.target.closest('button[data-doc-recompare]');
    if (recompBtn) {
      const docId = recompBtn.dataset.docRecompare;
      try {
        recompBtn.disabled = true;
        const res = await api(
          `/api/contracts/${encodeURIComponent(state.activeContractId)}/contractors/${encodeURIComponent(contractorId)}/documents/${encodeURIComponent(docId)}/compare`,
          { method: 'POST' }
        );
        if (res && res.document) {
          const idx = (state.contractorDocs || []).findIndex((d) => d.id === docId);
          if (idx !== -1) state.contractorDocs[idx] = res.document;
          renderContractorDocsPanels();
          showToast('OCR comparison refreshed against latest form & requirements.');
        }
      } catch (err) {
        showToast(err.message || 'Could not re-compare document.', true);
      } finally {
        recompBtn.disabled = false;
      }
      return;
    }

    const fillBtn = e.target.closest('button[data-ocr-fill-key]');
    if (fillBtn) {
      const docId = fillBtn.dataset.ocrFillDoc;
      const fieldKey = fillBtn.dataset.ocrFillKey;
      const docObj = (state.contractorDocs || []).find((d) => d.id === docId);
      const comp = docObj && docObj.ocrAnalysis && (docObj.ocrAnalysis.comparisons || []).find((r) => r.fieldKey === fieldKey);
      if (!comp) return;

      if (!els.viewForm.classList.contains('hidden') && state.editingId === contractorId) {
        state.formData[fieldKey] = comp.docValueRaw;
        state.isDirty = true;
        renderForm();
        refreshLiveCalculations();
        showToast(`Filled "${comp.label}" into form — click Save Contractor to save.`);
      } else {
        const contractor = state.contractors.find((c) => c.id === contractorId);
        if (!contractor) return;
        try {
          fillBtn.disabled = true;
          const payload = { ...contractor, [fieldKey]: comp.docValueRaw };
          await api(
            `/api/contracts/${encodeURIComponent(state.activeContractId)}/contractors/${encodeURIComponent(contractorId)}`,
            { method: 'PUT', body: JSON.stringify(payload) }
          );
          await api(
            `/api/contracts/${encodeURIComponent(state.activeContractId)}/contractors/${encodeURIComponent(contractorId)}/documents/${encodeURIComponent(docId)}/compare`,
            { method: 'POST' }
          );
          await loadContractWorkspace(state.activeContractId);
          openSummary(contractorId, { skipHistory: true });
          showToast(`Updated "${comp.label}" from OCR document.`);
        } catch (err) {
          showToast(err.message || 'Could not update contractor field.', true);
        } finally {
          fillBtn.disabled = false;
        }
      }
    }
  }

  function formatComparisonValue(field, val) {
    if (val === null || val === undefined || val === '') return '—';
    if (field.type === 'number' || (field.type === 'computed' && !field.isInteger)) {
      if (field.isPercent) return `${formatNumber(val)}%`;
      const numStr = formatNumber(val);
      return field.unit && field.unit !== '%' ? `${numStr} ${field.unit}` : numStr;
    }
    if (field.type === 'computed' && field.isInteger) {
      return `#${val}`;
    }
    if (field.type === 'date') {
      return formatDateDMY(val) || String(val);
    }
    return String(val);
  }

  function renderCompareView() {
    if (!els.compareSheet) return;
    const cfg = state.activeContract || DEFAULT_CONFIG;
    if (!state.contractors || state.contractors.length < 2) {
      els.compareSheet.innerHTML = `
        <div class="summary-header-box">
          <h3>${escapeHtml(cfg.project || 'Side-by-Side Bidder Comparison')}</h3>
          <div style="margin-top:6px;"><strong>Contract No:</strong> ${escapeHtml(cfg.contractNumber || '—')}</div>
        </div>
        <div class="empty-state">
          <h3>Need at least 2 bidders to compare</h3>
          <p>This contract currently has ${state.contractors ? state.contractors.length : 0} entered contractor(s). Add at least 2 contractors to compare them side-by-side.</p>
          <button type="button" class="btn btn-primary" data-compare-action="back-list">← Back to Contractors List</button>
        </div>
      `;
      return;
    }

    const matrix = buildComparisonMatrix(state.contractors, cfg, {
      filterMode: state.compareFilter || 'all',
      selectedIds: state.compareSelectedIds
    });
    const selectedIdSet = new Set(matrix.comparedBidders.map((b) => b.id));
    const estSub1 = cfg.requirements ? toNum(cfg.requirements.engineerEstimateSubTotal1) : null;
    const rank1 = matrix.comparedBidders.find((b) => b.rank === 1) || null;
    const responsiveCount = matrix.comparedBidders.filter((b) => b.qualification === 'Responsive').length;

    const chipsHtml = matrix.allBidders
      .map((b) => {
        const checked = selectedIdSet.has(b.id);
        return `
          <label class="compare-bidder-chip ${checked ? 'selected' : ''}">
            <input type="checkbox" data-compare-toggle-id="${escapeHtml(b.id)}" ${checked ? 'checked' : ''} />
            <span>${escapeHtml(b.bidderName)}${b.rank ? ` (#${b.rank})` : ''}</span>
          </label>
        `;
      })
      .join('');

    const filterBtns = [
      { id: 'all', label: `All L1 Rows (${matrix.totalRowCount})` },
      { id: 'summary', label: 'Summary & Bid Price' },
      { id: 'diff', label: '⚠ Differences & Issues Only' }
    ]
      .map((tab) => {
        const active = (state.compareFilter || 'all') === tab.id;
        return `<button type="button" class="btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}" data-compare-filter="${tab.id}">${escapeHtml(tab.label)}</button>`;
      })
      .join('');

    const headerColsHtml = matrix.comparedBidders
      .map((b) => {
        const qual = b.qualification || 'Pending';
        const qualCls =
          qual === 'Responsive' ? 'pill-pass' : qual === 'Non-Responsive' ? 'pill-fail' : 'pill-warn';
        const topToneCls =
          qual === 'Responsive' ? 'tone-pass' : qual === 'Non-Responsive' ? 'tone-fail' : 'tone-warn';
        const pctNum = b.percentageChange;
        const pctStr =
          pctNum !== null && pctNum !== undefined
            ? `${pctNum > 0 ? '+' : ''}${formatNumber(pctNum)}%`
            : '—';
        const pctCls = pctNum !== null && pctNum !== undefined ? (pctNum <= 0 ? 'text-good' : 'text-bad') : '';
        const sub1Str = b.subTotal1 !== null && b.subTotal1 !== undefined ? `Rs. ${formatNumber(b.subTotal1)}` : '—';
        const alertCount = (b.validityAlerts || []).length;
        return `
          <th class="compare-bidder-col ${topToneCls}">
            <div class="compare-bidder-title-block">
              <button type="button" class="compare-bidder-link" data-compare-summary-id="${escapeHtml(b.id)}" title="Open full L1 Summary">${escapeHtml(b.bidderName)}</button>
              <div class="compare-bidder-sub">${escapeHtml(b.cidaRegNo || 'No CIDA')}${b.grade ? ` · ${escapeHtml(b.grade)}` : ''}</div>
            </div>
            <div class="compare-bidder-badges">
              <span class="pill ${qualCls}">${escapeHtml(qual)}</span>
              ${b.rank ? `<span class="pill pill-pass">Rank #${b.rank}</span>` : ''}
            </div>
            <div class="compare-bidder-scorebox">
              <div class="compare-score-row">
                <span class="muted">Sub Total 1</span>
                <strong>${escapeHtml(sub1Str)}</strong>
              </div>
              <div class="compare-score-row">
                <span class="muted">vs Estimate</span>
                <strong class="${pctCls}">${escapeHtml(pctStr)}</strong>
              </div>
              <div class="compare-score-counts">
                <span class="cmp-mini-pill pass">${b.passCount} Pass</span>
                <span class="cmp-mini-pill fail">${b.failCount} Fail</span>
                <span class="cmp-mini-pill warn">${b.warnCount} Check</span>
              </div>
              ${alertCount > 0 ? `<div class="compare-score-alert">⏳ ${alertCount} Validity/Expiry Alert${alertCount === 1 ? '' : 's'}</div>` : ''}
            </div>
          </th>
        `;
      })
      .join('');

    const colSpanTotal = 1 + matrix.comparedBidders.length;
    const bodyRowsHtml =
      matrix.sections.length === 0
        ? `<tr><td colspan="${colSpanTotal}" style="text-align:center;padding:24px;" class="muted">No rows match the current comparison filter.</td></tr>`
        : matrix.sections
            .map((sec) => {
              const secHeaderRow = `<tr class="compare-section-row"><td class="compare-sticky-col">${escapeHtml(sec.title)}</td>${matrix.comparedBidders.map(() => '<td></td>').join('')}</tr>`;
              const rowsHtml = sec.rows
                .map((rowObj) => {
                  const f = rowObj.field;
                  const cellsHtml = rowObj.cells
                    .map((cell) => {
                      const valStr = formatComparisonValue(f, cell.value);
                      const isLowestCell =
                        f.key === 'subTotal1' &&
                        matrix.lowestSubTotal1 !== null &&
                        toNum(cell.value) === matrix.lowestSubTotal1;
                      let cellCls = '';
                      if (isLowestCell) cellCls = 'cmp-cell-lowest';
                      else if (cell.status === 'fail' || (cell.dateAlert && cell.dateAlert.severity === 'fail') || cell.flag === 'issue') {
                        cellCls = 'cmp-cell-fail';
                      } else if (cell.status === 'warn' || (cell.dateAlert && cell.dateAlert.severity === 'warn') || cell.flag === 'highlight') {
                        cellCls = 'cmp-cell-warn';
                      } else if (cell.status === 'pass') {
                        cellCls = 'cmp-cell-pass';
                      }

                      let statusBadge = '';
                      if (cell.dateAlert) {
                        statusBadge = `<span class="pill ${cell.dateAlert.severity === 'fail' ? 'pill-fail' : 'pill-warn'}">${escapeHtml(cell.dateAlert.shortBadge)}</span>`;
                      } else if (cell.status === 'pass') {
                        statusBadge = '<span class="pill pill-pass">Pass</span>';
                      } else if (cell.status === 'fail') {
                        statusBadge = '<span class="pill pill-fail">Fail</span>';
                      } else if (cell.status === 'warn') {
                        statusBadge = '<span class="pill pill-warn">Check</span>';
                      }
                      const lowestBadge = isLowestCell ? '<span class="pill pill-pass">Lowest Bid</span>' : '';
                      const flagBadge =
                        cell.flag === 'issue'
                          ? '<span class="pill pill-fail">Issue</span>'
                          : cell.flag === 'highlight'
                            ? '<span class="pill pill-warn">Flagged</span>'
                            : '';
                      const noteHtml = cell.comment
                        ? `<div class="cmp-cell-note">Note: ${escapeHtml(cell.comment)}</div>`
                        : '';
                      const isKeyNum = f.type === 'number' || f.type === 'computed' || f.key === 'qualification';

                      return `
                        <td class="${cellCls}">
                          <div class="cmp-cell-val ${isKeyNum ? 'is-strong' : ''}">${escapeHtml(valStr)}</div>
                          ${statusBadge || lowestBadge || flagBadge ? `<div class="cmp-cell-meta">${statusBadge}${lowestBadge}${flagBadge}</div>` : ''}
                          ${noteHtml}
                        </td>
                      `;
                    })
                    .join('');

                  return `
                    <tr>
                      <td class="compare-sticky-col">
                        <div><span class="compare-row-tag">Row ${f.row}</span><span class="compare-row-label">${escapeHtml(f.label)}</span></div>
                        ${rowObj.reqDisplay ? `<div class="compare-req-sub">Req: ${escapeHtml(rowObj.reqDisplay)}</div>` : ''}
                      </td>
                      ${cellsHtml}
                    </tr>
                  `;
                })
                .join('');
              return secHeaderRow + rowsHtml;
            })
            .join('');

    els.compareSheet.innerHTML = `
      <div class="summary-header-box">
        <h3>${escapeHtml(cfg.project || 'Side-by-Side Bidder Comparison')}</h3>
        <div class="muted">${escapeHtml(cfg.roadTitle || '')}</div>
        <div style="margin-top:6px;"><strong>Contract No:</strong> ${escapeHtml(cfg.contractNumber || '—')}</div>
      </div>

      <div class="compare-kpi-grid">
        <div class="compare-kpi-card">
          <div class="compare-kpi-label">Engineer's Estimate (Sub Total 1)</div>
          <div class="compare-kpi-val">${estSub1 !== null ? `Rs. ${formatNumber(estSub1)}` : 'Not Set'}</div>
        </div>
        <div class="compare-kpi-card">
          <div class="compare-kpi-label">Lowest Responsive Bid (Rank #1)</div>
          <div class="compare-kpi-val">${rank1 ? `Rs. ${formatNumber(rank1.subTotal1)}` : '—'}</div>
        </div>
        <div class="compare-kpi-card">
          <div class="compare-kpi-label">Bidders Compared</div>
          <div class="compare-kpi-val">${matrix.comparedBidders.length} of ${matrix.allBidders.length}</div>
        </div>
        <div class="compare-kpi-card">
          <div class="compare-kpi-label">Responsive in Selection</div>
          <div class="compare-kpi-val">${responsiveCount} / ${matrix.comparedBidders.length}</div>
        </div>
      </div>

      <div class="compare-controls-card no-print">
        <div class="compare-controls-top">
          <strong>Select Bidders to Compare (${matrix.comparedBidders.length} selected):</strong>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-secondary" data-compare-preset="all">Select All</button>
            <button type="button" class="btn btn-sm btn-secondary" data-compare-preset="responsive">Responsive Only</button>
          </div>
        </div>
        <div class="compare-chip-row">${chipsHtml}</div>
        <div class="compare-controls-bottom">
          <div class="compare-filter-tabs">${filterBtns}</div>
          <span class="compare-row-counter">Showing <strong>${matrix.shownRowCount}</strong> of ${matrix.totalRowCount} rows</span>
        </div>
      </div>

      <div class="compare-table-wrap">
        <table class="compare-table">
          <thead>
            <tr>
              <th class="compare-sticky-col compare-corner-th">
                <div class="compare-corner-title">L1 Criterion &amp; Requirement</div>
                <div class="compare-corner-sub">Click any bidder name to view their full L1 Summary report.</div>
                <div class="compare-legend">
                  <span class="cmp-leg-item"><span class="cmp-dot pass"></span> Pass</span>
                  <span class="cmp-leg-item"><span class="cmp-dot fail"></span> Fail</span>
                  <span class="cmp-leg-item"><span class="cmp-dot warn"></span> Check</span>
                  <span class="cmp-leg-item"><span class="cmp-dot low"></span> Lowest Bid</span>
                </div>
              </th>
              ${headerColsHtml}
            </tr>
          </thead>
          <tbody>${bodyRowsHtml}</tbody>
        </table>
      </div>
    `;
  }

  function openCompareView(options = {}) {
    if (!state.activeContractId) return;
    if (!hasPermission('canRead')) {
      showToast('Read permission is required to compare bidders.', true);
      return;
    }
    renderCompareView();
    switchView('compare', options);
  }

  function openSettings(contractId = null, options = {}) {
    state.editingContractId = contractId || null;
    state.isDirty = false;
    const found = contractId ? state.contracts.find((c) => c.id === contractId) || state.activeContract : null;
    const cfg = found || JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    const reqs = cfg.requirements || {};

    els.settingsPageTitle.textContent = contractId
      ? `Contract Settings: ${cfg.contractNumber || ''}`
      : 'Add New Contract Number';
    els.settingsBackBtn.textContent = contractId && state.activeContractId === contractId
      ? '← Back to Contractors List'
      : '← Back to All Contracts';

    let currentGroup = '';
    const html = [];

    for (const f of CONFIG_FIELDS) {
      if (f.group !== currentGroup) {
        currentGroup = f.group;
        html.push(`<div class="group-divider">${escapeHtml(currentGroup)}</div>`);
      }
      const val = f.reqKey ? reqs[f.reqKey] : cfg[f.key];
      const valStr = val !== null && val !== undefined ? String(val) : '';

      let inputEl = '';
      if (f.type === 'textarea') {
        inputEl = `<textarea class="field-control" data-cfg-key="${escapeHtml(f.key)}" data-cfg-req="${f.reqKey ? '1' : '0'}">${escapeHtml(valStr)}</textarea>`;
      } else if (f.type === 'number') {
        inputEl = `<input type="number" step="any" class="field-control" data-cfg-key="${escapeHtml(f.key)}" data-cfg-req="${f.reqKey ? '1' : '0'}" value="${escapeHtml(valStr)}" />`;
      } else if (f.type === 'date') {
        const dateVal = normalizeDateInput(valStr);
        const dmyVal = formatDateDMY(valStr);
        const legacyAttr = valStr && !dateVal ? ` data-legacy-val="${escapeHtml(valStr)}"` : '';
        inputEl = `
          <input type="text" class="field-control date-control" data-cfg-key="${escapeHtml(f.key)}" data-cfg-req="${f.reqKey ? '1' : '0'}" data-cfg-date="1" value="${escapeHtml(dmyVal)}" placeholder="DD-MM-YYYY" autocomplete="off"${legacyAttr} ${f.required ? 'required' : ''} />
          <label class="btn btn-sm btn-secondary date-picker-wrap" title="Pick date from calendar">📅<input type="date" class="date-native-overlay" data-cfg-picker-for="${escapeHtml(f.key)}" value="${escapeHtml(dateVal)}" tabindex="-1" /></label>
          <button type="button" class="btn btn-sm btn-secondary date-clear-btn" data-clear-cfg-date="${escapeHtml(f.key)}" title="Clear date">Clear</button>
        `;
      } else {
        inputEl = `<input type="text" class="field-control" data-cfg-key="${escapeHtml(f.key)}" data-cfg-req="${f.reqKey ? '1' : '0'}" value="${escapeHtml(valStr)}" ${f.required ? 'required' : ''} />`;
      }

      const previewHtml =
        f.type === 'number'
          ? `<div class="formatted-preview" data-cfg-preview="${escapeHtml(f.key)}">${toNum(val) !== null ? `Formatted: ${formatNumber(val)}` : ''
          }</div>`
          : f.type === 'date'
            ? `<div class="formatted-preview" data-cfg-preview="${escapeHtml(f.key)}">${
                valStr && !normalizeDateInput(valStr)
                  ? `Previous value: "${escapeHtml(valStr)}" — enter DD-MM-YYYY or pick from calendar.`
                  : formatDateDMY(valStr)
                    ? `Format (DD-MM-YYYY): ${escapeHtml(formatDateDMY(valStr))}`
                    : 'Format: DD-MM-YYYY (e.g. 21-12-2026)'
              }</div>`
            : '';

      const autoSubBtn =
        f.key === 'engineerEstimateSubTotal1'
          ? `<div class="field-extras"><button type="button" id="auto-calc-est-btn" class="btn btn-sm btn-secondary">Auto-calculate from Estimate − Contingencies − Provisional Sum</button></div>`
          : '';

      const settingsCfg = { requirements: reqs };
      const isHiddenBridgeField = !isFieldVisibleForContext(f, {}, settingsCfg);

      html.push(`
        <div class="field-card${isHiddenBridgeField ? ' hidden' : ''}" data-cfg-card="${escapeHtml(f.key)}">
          <div class="field-head">
            <div class="field-label-wrap">
              <span class="field-label">${escapeHtml(f.label)}</span>
              ${f.required ? '<span class="pill pill-warn">Required</span>' : ''}
            </div>
          </div>
          <div class="field-input-row">${inputEl}</div>
          ${previewHtml}
          ${autoSubBtn}
        </div>
      `);
    }

    els.settingsFieldsContainer.innerHTML = html.join('');
    switchView('settings', options);
  }

  async function saveSettings() {
    const payload = {
      contractNumber: '',
      project: '',
      roadTitle: '',
      sheetTitle: 'RESPONSIVENESS CHECK (L1)',
      requirements: {}
    };

    const inputs = els.settingsFieldsContainer.querySelectorAll('[data-cfg-key]');
    inputs.forEach((el) => {
      const key = el.dataset.cfgKey;
      const isReq = el.dataset.cfgReq === '1';
      let val =
        el.dataset.cfgDate === '1' && !el.value && el.dataset.legacyVal && el.dataset.touched !== '1'
          ? el.dataset.legacyVal
          : el.value;
      if (el.dataset.cfgDate === '1' && val) {
        const norm = normalizeDateInput(val);
        if (norm) val = norm;
      }
      if (isReq) {
        payload.requirements[key] = val;
      } else {
        payload[key] = val;
      }
    });

    if (!payload.contractNumber || !payload.contractNumber.trim()) {
      showToast('Please enter a Contract Number.', true);
      const numInput = els.settingsFieldsContainer.querySelector('[data-cfg-key="contractNumber"]');
      if (numInput) numInput.focus();
      return;
    }

    try {
      let targetContractId = state.editingContractId;
      if (state.editingContractId) {
        const res = await api(`/api/contracts/${encodeURIComponent(state.editingContractId)}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        targetContractId = res.contract.id;
        showToast('Contract settings updated.');
      } else {
        const res = await api('/api/contracts', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        targetContractId = res.contract.id;
        showToast(`Contract "${res.contract.contractNumber}" created.`);
      }
      state.isDirty = false;
      await loadContracts();
      await openContractList(targetContractId);
      await loadNotifications(true);
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function loadAdminUsers(showErrors = true) {
    if (!state.user || state.user.role !== 'admin') return;
    try {
      const res = await api('/api/admin/users');
      state.adminUsers = res.users || [];
      updateUserUI();
      if (!els.viewUsers.classList.contains('hidden')) {
        renderAdminUsers();
      }
    } catch (err) {
      if (showErrors && err.message !== 'Authentication required') {
        showToast(err.message, true);
      }
    }
  }

  function formatPermissionBadges(user) {
    if (user.role === 'admin') {
      return '<div class="perm-badges"><span class="perm-badge-item perm-all">Full Admin Access</span></div>';
    }
    const p = user.permissions || {};
    const items = [];
    if (p.canRead) items.push('<span class="perm-badge-item">Read</span>');
    if (p.canCreate) items.push('<span class="perm-badge-item">Add</span>');
    if (p.canEdit) items.push('<span class="perm-badge-item">Edit</span>');
    if (p.canDelete) items.push('<span class="perm-badge-item perm-delete">Delete</span>');
    if (items.length === 4) {
      return '<div class="perm-badges"><span class="perm-badge-item perm-all">All (Read · Add · Edit · Delete)</span></div>';
    }
    if (items.length === 1 && p.canRead) {
      return '<div class="perm-badges"><span class="perm-badge-item perm-readonly">Read Only</span></div>';
    }
    if (items.length === 0) {
      return '<div class="perm-badges"><span class="perm-badge-item perm-none">No Data Access</span></div>';
    }
    if (p.canMessageAdmin === false && p.canMessageStaff === false) {
      items.push('<span class="perm-badge-item perm-delete">Chat Blocked</span>');
    } else if (p.canMessageStaff === false) {
      items.push('<span class="perm-badge-item perm-none">No Staff Chat</span>');
    } else if (p.canMessageAdmin === false) {
      items.push('<span class="perm-badge-item perm-none">No Admin Chat</span>');
    }
    return `<div class="perm-badges">${items.join('')}</div>`;
  }

  function openPermissionsModal(userId) {
    const target = state.adminUsers.find((u) => u.id === userId);
    if (!target || target.role === 'admin') return;
    state.editingPermUserId = userId;
    const p = target.permissions || {};
    els.permModalUser.textContent = `${target.fullName} (${target.email})`;
    els.permRead.checked = p.canRead !== undefined ? Boolean(p.canRead) : true;
    els.permCreate.checked = p.canCreate !== undefined ? Boolean(p.canCreate) : true;
    els.permEdit.checked = p.canEdit !== undefined ? Boolean(p.canEdit) : true;
    els.permDelete.checked = Boolean(p.canDelete);
    els.permMsgAdmin.checked = p.canMessageAdmin !== false;
    els.permMsgStaff.checked = p.canMessageStaff !== false;
    els.permSaveBtn.textContent = target.status === 'pending' ? 'Save & Approve' : 'Save Permissions';
    els.permModal.classList.remove('hidden');
  }

  function closePermissionsModal() {
    state.editingPermUserId = null;
    els.permModal.classList.add('hidden');
  }

  function renderAdminUsers() {
    const users = state.adminUsers || [];
    const counts = {
      all: users.length,
      pending: users.filter((u) => u.status === 'pending').length,
      approved: users.filter((u) => u.status === 'approved').length,
      rejected: users.filter((u) => u.status === 'rejected').length
    };
    els.usersCountAll.textContent = String(counts.all);
    els.usersCountPending.textContent = String(counts.pending);
    els.usersCountApproved.textContent = String(counts.approved);
    els.usersCountRejected.textContent = String(counts.rejected);

    document.querySelectorAll('[data-user-filter]').forEach((btn) => {
      const isActive = btn.dataset.userFilter === state.userFilter;
      btn.classList.toggle('btn-primary', isActive);
      btn.classList.toggle('btn-secondary', !isActive);
    });

    const filtered = state.userFilter === 'all' ? users : users.filter((u) => u.status === state.userFilter);
    if (filtered.length === 0) {
      els.usersTableWrap.classList.add('hidden');
      els.usersEmpty.classList.remove('hidden');
      els.usersTbody.innerHTML = '';
      return;
    }

    els.usersTableWrap.classList.remove('hidden');
    els.usersEmpty.classList.add('hidden');

    els.usersTbody.innerHTML = filtered
      .map((u) => {
        const isSelf = state.user && state.user.id === u.id;
        const statusCls = u.status === 'approved' ? 'status-pass' : u.status === 'rejected' ? 'status-fail' : 'status-pending';
        const statusLabel = u.status === 'approved' ? 'Approved' : u.status === 'rejected' ? 'Rejected' : 'Pending';
        const resetStatus = u.passwordResetStatus || 'none';
        let resetTag = '';
        if (resetStatus === 'pending') {
          const reqNote = u.passwordResetRequestedNote ? ` title="${escapeHtml(u.passwordResetRequestedNote)}"` : '';
          resetTag = `<div class="reset-status-tag"${reqNote}>🔑 Reset Requested</div>`;
        } else if (resetStatus === 'issued') {
          resetTag = '<div class="reset-status-tag issued">🔑 Code Issued (15m)</div>';
        }
        const actions = [];
        if (u.role !== 'admin') {
          actions.push(`<button type="button" class="btn btn-sm btn-secondary" data-user-action="permissions" data-user-id="${escapeHtml(u.id)}">Permissions</button>`);
        }
        if (u.role !== 'admin' && u.status === 'approved') {
          const resetBtnCls = resetStatus === 'pending' ? 'btn-primary' : 'btn-secondary';
          const resetBtnText = resetStatus === 'pending' ? 'Issue Reset Code' : 'Reset Code';
          actions.push(`<button type="button" class="btn btn-sm ${resetBtnCls}" data-user-action="issue-reset" data-user-id="${escapeHtml(u.id)}">${resetBtnText}</button>`);
          if (resetStatus === 'pending' || resetStatus === 'issued') {
            actions.push(`<button type="button" class="btn btn-sm btn-link" data-user-action="dismiss-reset" data-user-id="${escapeHtml(u.id)}">Dismiss Reset</button>`);
          }
        }
        if (u.status !== 'approved') {
          actions.push(`<button type="button" class="btn btn-sm btn-primary" data-user-action="approve" data-user-id="${escapeHtml(u.id)}">Approve</button>`);
        }
        if (!isSelf && u.status !== 'rejected') {
          actions.push(`<button type="button" class="btn btn-sm btn-secondary" data-user-action="reject" data-user-id="${escapeHtml(u.id)}">Reject</button>`);
        }
        if (!isSelf) {
          actions.push(`<button type="button" class="btn btn-sm btn-danger" data-user-action="delete" data-user-id="${escapeHtml(u.id)}">Delete</button>`);
        } else {
          actions.push('<span class="muted">Current Admin</span>');
        }
        const avatarHtml = buildAvatarInnerHtml(u.avatarUrl, u.fullName, u.email);
        return `
          <tr>
            <td data-label="Name">
              <div class="admin-user-cell">
                <span class="user-avatar-sm">${avatarHtml}</span>
                <strong>${escapeHtml(u.fullName)}</strong>
              </div>
            </td>
            <td data-label="Email">${escapeHtml(u.email)}</td>
            <td data-label="Designation">${escapeHtml(u.designation || '—')}</td>
            <td data-label="Role">${escapeHtml(u.role === 'admin' ? 'Admin' : 'Staff')}</td>
            <td data-label="Status"><span class="status-pill ${statusCls}">${statusLabel}</span>${resetTag}</td>
            <td data-label="Permissions">${formatPermissionBadges(u)}</td>
            <td class="actions-cell">${actions.join('')}</td>
          </tr>
        `;
      })
      .join('');
  }

  async function loadDashboard(showErrors = true) {
    try {
      const data = await api('/api/dashboard');
      state.dashboard = data;
      updateStoragePill(data.storage);
      if (!els.viewDashboard.classList.contains('hidden')) {
        renderDashboard();
      }
    } catch (err) {
      if (showErrors && err.message !== 'Authentication required') {
        showToast(err.message, true);
      }
    }
  }

  function renderDashboard() {
    const data = state.dashboard || {
      totals: {
        contracts: state.contracts.length,
        submissions: 0,
        responsive: 0,
        nonResponsive: 0,
        pendingReview: 0,
        uniqueContractors: 0,
        pendingApprovals: null
      },
      contractsSummary: [],
      recentSubmissions: []
    };

    const user = state.user;
    const isAdmin = Boolean(user && user.role === 'admin');
    const totals = data.totals || {};

    els.dashWelcomeTitle.textContent = user && user.fullName ? `Welcome back, ${user.fullName}` : 'Welcome to L1 Evaluation Portal';
    const baseSub = `${totals.contracts || 0} Contract Number${totals.contracts === 1 ? '' : 's'} · ${totals.submissions || 0} Bidder Submission${totals.submissions === 1 ? '' : 's'} tracked.`;
    els.dashWelcomeSub.textContent = !hasPermission('canRead')
      ? `${baseSub} (Dashboard overview only)`
      : baseSub;

    const pendingApprovals = Number(totals.pendingApprovals || 0);
    els.dashPendingUsersCount.textContent = String(pendingApprovals);
    els.dashPendingUsersAlert.classList.toggle('hidden', !isAdmin || pendingApprovals <= 0);

    const subs = Number(totals.submissions || 0);
    const resp = Number(totals.responsive || 0);
    const nonResp = Number(totals.nonResponsive || 0);
    const pend = Number(totals.pendingReview || 0);
    const passPct = subs > 0 ? Math.round((resp / subs) * 100) : 0;

    els.dashKpiContracts.textContent = String(totals.contracts || 0);
    els.dashKpiSubmissions.textContent = String(subs);
    els.dashKpiResponsive.textContent = String(resp);
    els.dashKpiResponsiveRate.textContent = subs > 0 ? `${passPct}% responsive rate` : 'No submissions yet';
    els.dashKpiProfiles.textContent = String(totals.uniqueContractors || 0);

    const respBarPct = subs > 0 ? (resp / subs) * 100 : 0;
    const nonRespBarPct = subs > 0 ? (nonResp / subs) * 100 : 0;
    const pendBarPct = subs > 0 ? Math.max(0, 100 - respBarPct - nonRespBarPct) : 0;
    els.dashBarResponsive.style.width = `${respBarPct}%`;
    els.dashBarNonresponsive.style.width = `${nonRespBarPct}%`;
    els.dashBarPending.style.width = `${pendBarPct}%`;
    els.dashLegResponsive.textContent = `${resp} (${subs > 0 ? Math.round(respBarPct) : 0}%)`;
    els.dashLegNonresponsive.textContent = `${nonResp} (${subs > 0 ? Math.round(nonRespBarPct) : 0}%)`;
    els.dashLegPending.textContent = `${pend} (${subs > 0 ? Math.round(pendBarPct) : 0}%)`;
    if (els.dashPassBadge) {
      els.dashPassBadge.textContent = subs > 0 ? `${passPct}% Pass` : 'No Bids';
    }

    if (els.dashValidityAlertsPanel && els.dashValidityAlertsList) {
      const vAlerts = Array.isArray(data.validityAlerts) ? data.validityAlerts : [];
      if (vAlerts.length === 0) {
        els.dashValidityAlertsPanel.classList.add('hidden');
        els.dashValidityAlertsList.innerHTML = '';
      } else {
        els.dashValidityAlertsPanel.classList.remove('hidden');
        if (els.dashValidityAlertsCount) {
          const hasFail = vAlerts.some((a) => a.severity === 'fail');
          els.dashValidityAlertsCount.className = `pill ${hasFail ? 'pill-fail' : 'pill-warn'}`;
          els.dashValidityAlertsCount.textContent = `${vAlerts.length} Alert${vAlerts.length === 1 ? '' : 's'}`;
        }
        els.dashValidityAlertsList.innerHTML = vAlerts
          .map(
            (a) => `
              <button type="button" class="dash-validity-item sev-${a.severity === 'fail' ? 'fail' : 'warn'}" data-alert-contract-id="${escapeHtml(a.contractId)}" data-alert-contractor-id="${escapeHtml(a.contractorId)}">
                <div class="dash-validity-main">
                  <div class="dash-validity-top">${escapeHtml(a.bidderName)} · <span class="muted">${escapeHtml(a.contractNumber)}</span></div>
                  <div class="dash-validity-msg">${escapeHtml(a.message)}</div>
                </div>
                <span class="pill ${a.severity === 'fail' ? 'pill-fail' : 'pill-warn'}">${escapeHtml(a.shortBadge)}</span>
              </button>
            `
          )
          .join('');
      }
    }

    const q = (els.dashContractsSearch.value || '').trim().toLowerCase();
    const contractsList = (data.contractsSummary || []).filter((c) => {
      if (!q) return true;
      return (
        String(c.contractNumber || '').toLowerCase().includes(q) ||
        String(c.project || '').toLowerCase().includes(q) ||
        String(c.roadTitle || '').toLowerCase().includes(q)
      );
    });

    if (contractsList.length === 0) {
      els.dashContractsTableWrap.classList.add('hidden');
      els.dashContractsEmpty.classList.remove('hidden');
      els.dashContractsEmpty.innerHTML = hasPermission('canCreate')
        ? '<h3>No Contract Numbers yet</h3><p>Click <strong>+ Add New Contract</strong> above to create your first Contract Number.</p>'
        : '<h3>No Contract Numbers yet</h3><p>No Contract Numbers have been created yet.</p>';
      els.dashContractsTbody.innerHTML = '';
    } else {
      els.dashContractsTableWrap.classList.remove('hidden');
      els.dashContractsEmpty.classList.add('hidden');
      els.dashContractsTbody.innerHTML = contractsList
        .map((c) => {
          const estStr = c.engineerEstimateSubTotal1 !== null ? `Rs. ${formatNumber(c.engineerEstimateSubTotal1)}` : 'Not Set';
          const lowStr =
            c.lowestEvaluatedBid !== null
              ? `<strong>Rs. ${formatNumber(c.lowestEvaluatedBid)}</strong><div class="muted" style="font-size:0.78rem;">${escapeHtml(c.lowestBidderName || '')}</div>`
              : '<span class="muted">—</span>';
          const biddersInfo =
            c.contractorCount > 0
              ? `<strong>${c.contractorCount}</strong> <span class="muted" style="font-size:0.78rem;">(${c.responsiveCount} Resp)</span>`
              : '<span class="muted">0</span>';
          const rowBtns = [];
          if (hasPermission('canRead')) {
            rowBtns.push(`<button type="button" class="btn btn-sm btn-primary" data-dash-contract="open" data-contract-id="${escapeHtml(c.id)}">Open</button>`);
          }
          if (hasPermission('canCreate')) {
            rowBtns.push(`<button type="button" class="btn btn-sm btn-secondary" data-dash-contract="add" data-contract-id="${escapeHtml(c.id)}">+ Bidder</button>`);
          }
          if (hasPermission('canEdit')) {
            rowBtns.push(`<button type="button" class="btn btn-sm btn-secondary" data-dash-contract="settings" data-contract-id="${escapeHtml(c.id)}">Settings</button>`);
          }
          const actionsHtml = rowBtns.length
            ? rowBtns.join('')
            : '<span class="pill pill-neutral">Overview Only</span>';
          return `
            <tr>
              <td data-label="Contract No."><span class="contract-num-badge">${escapeHtml(c.contractNumber)}</span></td>
              <td data-label="Project"><strong>${escapeHtml(c.project || 'Untitled Project')}</strong></td>
              <td data-label="Bidders">${biddersInfo}</td>
              <td data-label="Engineer Estimate">${estStr}</td>
              <td data-label="Lowest Bid">${lowStr}</td>
              <td class="actions-cell">${actionsHtml}</td>
            </tr>
          `;
        })
        .join('');
    }

    const recent = data.recentSubmissions || [];
    if (recent.length === 0) {
      els.dashRecentEmpty.classList.remove('hidden');
      els.dashRecentList.innerHTML = '';
    } else {
      els.dashRecentEmpty.classList.add('hidden');
      els.dashRecentList.innerHTML = recent
        .map((r) => {
          const statusCls =
            r.qualification === 'Responsive'
              ? 'status-pass'
              : r.qualification === 'Non-Responsive'
                ? 'status-fail'
                : 'status-pending';
          const bidStr = r.subTotal1 !== null && r.subTotal1 !== undefined ? `Rs. ${formatNumber(r.subTotal1)}` : '—';
          return `
            <button type="button" class="dash-recent-item" data-recent-contract-id="${escapeHtml(r.contractId)}" data-recent-id="${escapeHtml(r.id)}">
              <div class="dash-recent-head">
                <div class="dash-recent-name">${escapeHtml(r.bidderName)}</div>
                <span class="status-pill ${statusCls}">${escapeHtml(r.qualification)}</span>
              </div>
              <div class="dash-recent-foot">
                <div class="dash-recent-meta">${escapeHtml(r.contractNumber)} · ${escapeHtml(r.cidaRegNo || 'No CIDA')}${r.grade ? ` (${escapeHtml(r.grade)})` : ''}</div>
                <div class="dash-recent-bid">${bidStr}</div>
              </div>
            </button>
          `;
        })
        .join('');
    }
  }

  async function openDashboard(options = {}) {
    state.activeContractId = null;
    state.activeContract = null;
    switchView('dashboard', options);
    renderDashboard();
    await loadDashboard();
  }

  function getReadNotifKey() {
    return `l1_read_notifs_${state.user ? state.user.id : 'anon'}`;
  }

  function getReadNotifSet() {
    try {
      const raw = JSON.parse(localStorage.getItem(getReadNotifKey()) || '[]');
      return new Set(Array.isArray(raw) ? raw : []);
    } catch {
      return new Set();
    }
  }

  function saveReadNotifSet(set) {
    try {
      localStorage.setItem(getReadNotifKey(), JSON.stringify(Array.from(set).slice(-200)));
    } catch {
      // ignore storage quota errors
    }
  }

  function formatRelativeTime(ts) {
    if (!ts) return '';
    const diffMs = Date.now() - new Date(ts).getTime();
    if (Number.isNaN(diffMs) || diffMs < 0) return '';
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return formatLocalDateDMY(ts);
  }

  function updateNotifBadges() {
    const readSet = getReadNotifSet();
    const unread = (state.notifications || []).filter((n) => !readSet.has(n.id)).length;
    const text = unread > 99 ? '99+' : String(unread);

    [els.sideNotifBadge, els.headerNotifBadge, els.dashNotifBadge].forEach((badge) => {
      if (!badge) return;
      badge.textContent = text;
      badge.classList.toggle('hidden', unread === 0);
    });
    if (els.notifUnreadPill) {
      els.notifUnreadPill.textContent = `${unread} new`;
      els.notifUnreadPill.classList.toggle('hidden', unread === 0);
    }
  }

  function renderNotifications() {
    const readSet = getReadNotifSet();
    document.querySelectorAll('[data-notif-filter]').forEach((btn) => {
      const isActive = btn.dataset.notifFilter === state.notifFilter;
      btn.classList.toggle('btn-primary', isActive);
      btn.classList.toggle('btn-secondary', !isActive);
    });

    if (els.notifClearAllBtn) {
      els.notifClearAllBtn.classList.toggle('hidden', !(state.notifications && state.notifications.length > 0));
    }

    const filtered = (state.notifications || []).filter((n) => {
      if (state.notifFilter === 'unread') return !readSet.has(n.id);
      if (state.notifFilter === 'auth') return n.subtype === 'login' || n.subtype === 'logout';
      if (state.notifFilter === 'entries') return n.subtype === 'contract_created' || n.subtype === 'contractor_created';
      return true;
    });

    if (filtered.length === 0) {
      els.notifList.classList.add('hidden');
      els.notifEmpty.classList.remove('hidden');
      els.notifList.innerHTML = '';
      return;
    }

    els.notifList.classList.remove('hidden');
    els.notifEmpty.classList.add('hidden');

    els.notifList.innerHTML = filtered
      .map((n) => {
        const isUnread = !readSet.has(n.id);
        let icon = '📋';
        if (n.category === 'approval') icon = '⏳';
        else if (n.category === 'message') icon = '💬';
        else if (n.category === 'alert') icon = '⚠️';
        else if (n.subtype === 'login') icon = '🔓';
        else if (n.subtype === 'logout') icon = '🔒';
        else if (n.subtype === 'contract_created') icon = '📁';
        else if (n.subtype === 'contractor_created') icon = '👷';
        const sevCls = n.severity === 'high' ? 'sev-high' : n.severity === 'medium' ? 'sev-medium' : 'sev-info';
        const timeStr = formatRelativeTime(n.timestamp);
        const actorRoleLabel = n.actorRole ? (n.actorRole === 'admin' ? 'Admin' : 'Staff') : '';
        const actorText = n.actorName
          ? `${n.actorName}${actorRoleLabel ? ` (${actorRoleLabel})` : ''}`
          : '';
        const actorAvatar = n.actorAvatarUrl || (n.actorId ? findUserAvatar(n.actorId) : '');
        const iconHtml =
          actorAvatar && String(actorAvatar).startsWith('data:image/')
            ? `<img src="${escapeHtml(actorAvatar)}" alt="${escapeHtml(n.actorName || 'User')}" />`
            : icon;
        return `
          <div class="notif-item ${isUnread ? 'unread' : ''}">
            <button type="button" class="notif-item-main" data-notif-id="${escapeHtml(n.id)}">
              <span class="notif-item-icon ${sevCls}">${iconHtml}</span>
              <div class="notif-item-body">
                <div class="notif-item-top">
                  <span class="notif-item-title">${escapeHtml(n.title)}</span>
                  ${isUnread ? '<span class="notif-unread-dot" aria-label="Unread"></span>' : ''}
                </div>
                <div class="notif-item-msg">${escapeHtml(n.message)}</div>
                ${actorText || timeStr
              ? `<div class="notif-item-foot">
                        ${actorText ? `<span class="notif-actor-pill">👤 By ${escapeHtml(actorText)}</span>` : '<span></span>'}
                        ${timeStr ? `<span class="notif-item-time">${escapeHtml(timeStr)}</span>` : ''}
                      </div>`
              : ''
            }
              </div>
            </button>
            <button type="button" class="notif-delete-btn" data-delete-notif-id="${escapeHtml(n.id)}" title="Delete notification" aria-label="Delete notification">🗑</button>
          </div>
        `;
      })
      .join('');
  }

  async function loadNotifications(silent = true) {
    if (!state.token) {
      state.notifications = [];
      updateNotifBadges();
      return;
    }
    try {
      const res = await api('/api/notifications');
      const list = res.notifications || [];
      const myId = state.user ? String(state.user.id || '') : '';
      if (silent && state.knownNotifIds.size > 0) {
        const newEntry = list.find(
          (n) =>
            (n.subtype === 'contract_created' || n.subtype === 'contractor_created') &&
            (!n.actorId || n.actorId !== myId) &&
            !state.knownNotifIds.has(n.id)
        );
        if (newEntry) {
          showToast(`🔔 ${newEntry.title}: ${newEntry.message}`);
        }
      }
      state.notifications = list;
      state.knownNotifIds = new Set(list.map((n) => n.id));
      updateNotifBadges();
      if (!els.notifDrawer.classList.contains('hidden')) {
        renderNotifications();
      }
    } catch {
      // background fetch failures are non-fatal
    }
  }

  function openNotifDrawer() {
    closeSidebar();
    els.notifBackdrop.classList.remove('hidden');
    els.notifDrawer.classList.remove('hidden');
    renderNotifications();
    loadNotifications(true);
  }

  function closeNotifDrawer() {
    els.notifBackdrop.classList.add('hidden');
    els.notifDrawer.classList.add('hidden');
  }

  let swReg = null;
  let pushSubscribed = false;
  let currentPushEndpoint = '';
  let pollWorker = null;
  let workerTickCount = 0;
  let seenMsgThreadStamp = new Map();
  let msgSummaryInitialized = false;
  const notifiedIncomingCallIds = new Set();

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        swReg = reg;
        return navigator.serviceWorker.ready;
      })
      .then((readyReg) => {
        swReg = readyReg;
        if (state.token && getDeviceNotifPermission() === 'granted') {
          ensureWebPushSubscribed(false);
        }
      })
      .catch(() => {});

    navigator.serviceWorker.addEventListener('message', (event) => {
      const data = event && event.data;
      if (!data) return;
      if (data.type === 'ACCOUNT_APPROVED') {
        if (!state.token) {
          pollPendingApprovalStatus();
        }
        return;
      }
      if (data.type !== 'FOCUS_CHAT') return;
      if (!state.token || !state.user) return;
      openMessagesView(data.partnerId || null);
    });
  }

  function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  async function getReadyServiceWorker(timeoutMs = 1500) {
    if (swReg && swReg.active) return swReg;
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
    try {
      const ready = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((resolve) => setTimeout(() => resolve(null), timeoutMs))
      ]);
      if (ready) swReg = ready;
      return ready;
    } catch {
      return null;
    }
  }

  async function ensureWebPushSubscribed(showErrors = false) {
    if (!state.token || getDeviceNotifPermission() !== 'granted') return false;
    try {
      const readyReg = await getReadyServiceWorker(3000);
      if (!readyReg || !readyReg.pushManager) return false;

      let sub = await readyReg.pushManager.getSubscription();
      if (!sub) {
        const keyRes = await api('/api/push/vapid-public-key');
        if (!keyRes || !keyRes.publicKey) return false;
        sub = await readyReg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyRes.publicKey)
        });
      }
      if (!sub) return false;
      const jsonSub = sub.toJSON ? sub.toJSON() : JSON.parse(JSON.stringify(sub));
      await api('/api/push/subscribe', {
        method: 'POST',
        body: JSON.stringify({ subscription: jsonSub })
      });
      currentPushEndpoint = jsonSub.endpoint || '';
      pushSubscribed = true;
      updateDeviceNotifUI();
      return true;
    } catch (err) {
      pushSubscribed = false;
      if (showErrors) {
        showToast('Background Web Push unavailable on this browser/network; using active-tab alerts.', true);
      }
      return false;
    }
  }

  function getDeviceNotifPermission() {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return window.Notification.permission || 'default';
  }

  function updateDeviceNotifUI() {
    const perm = getDeviceNotifPermission();
    const showEnableBtn = perm === 'default' || perm === 'denied';
    if (els.dashDeviceNotifBtn) {
      els.dashDeviceNotifBtn.classList.toggle('hidden', !showEnableBtn || perm === 'unsupported');
      els.dashDeviceNotifBtn.textContent = perm === 'denied' ? '🔕 Alerts Blocked' : '📲 Enable Device Alerts';
    }
    if (els.messagesDeviceNotifBtn) {
      els.messagesDeviceNotifBtn.classList.toggle('hidden', !showEnableBtn || perm === 'unsupported');
      els.messagesDeviceNotifBtn.textContent = perm === 'denied' ? '🔕 Alerts Blocked' : '📲 Enable Alerts';
    }
    if (els.deviceNotifStatusPill) {
      els.deviceNotifStatusPill.classList.remove('status-pass', 'status-pending', 'status-fail');
      if (perm === 'granted') {
        els.deviceNotifStatusPill.textContent = pushSubscribed ? 'Background Push On' : 'Browser Alerts On';
        els.deviceNotifStatusPill.classList.add('status-pass');
      } else if (perm === 'denied') {
        els.deviceNotifStatusPill.textContent = 'Blocked';
        els.deviceNotifStatusPill.classList.add('status-fail');
      } else if (perm === 'unsupported') {
        els.deviceNotifStatusPill.textContent = 'Unsupported';
        els.deviceNotifStatusPill.classList.add('status-pending');
      } else {
        els.deviceNotifStatusPill.textContent = 'Off';
        els.deviceNotifStatusPill.classList.add('status-pending');
      }
    }
    if (els.profileEnableNotifBtn) {
      els.profileEnableNotifBtn.classList.toggle('hidden', perm === 'granted' || perm === 'unsupported');
      els.profileEnableNotifBtn.textContent = perm === 'denied' ? 'Blocked in Browser Settings' : 'Enable Device Alerts';
    }
    if (els.profileTestNotifBtn) {
      els.profileTestNotifBtn.classList.toggle('hidden', perm !== 'granted');
    }
  }

  function playMessageChime() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!callSession.audioCtx) callSession.audioCtx = new Ctx();
      if (callSession.audioCtx.state === 'suspended') {
        callSession.audioCtx.resume().catch(() => {});
      }
      const now = callSession.audioCtx.currentTime;
      const osc = callSession.audioCtx.createOscillator();
      const gain = callSession.audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.setValueAtTime(880, now + 0.09);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      osc.connect(gain);
      gain.connect(callSession.audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    } catch {
      // ignore autoplay blocks
    }
  }

  async function sendDeviceNotification({
    title,
    body,
    tag = 'rda-portal-alert',
    requireInteraction = false,
    partnerId = '',
    kind = 'message'
  }) {
    if (getDeviceNotifPermission() !== 'granted') return;
    const opts = {
      body: String(body || ''),
      tag,
      renotify: true,
      requireInteraction: Boolean(requireInteraction),
      data: { partnerId, kind, url: '/#messages' }
    };
    try {
      const readyReg = await getReadyServiceWorker(1200);
      if (readyReg && readyReg.showNotification) {
        await readyReg.showNotification(title, opts);
        return;
      }
    } catch {
      // fallback to window.Notification
    }
    try {
      const n = new window.Notification(title, opts);
      n.onclick = () => {
        try {
          window.focus();
        } catch {}
        if (state.token && state.user) {
          openMessagesView(partnerId || null);
        }
        n.close();
      };
    } catch {
      // ignore browser notification restrictions
    }
  }

  async function requestDeviceNotificationPermission() {
    const perm = getDeviceNotifPermission();
    if (perm === 'unsupported') {
      showToast('This browser does not support desktop notifications.', true);
      return;
    }
    if (perm === 'denied') {
      showToast('Notifications are blocked. Click the lock/site icon next to the browser URL bar and allow Notifications.', true);
      return;
    }
    try {
      const result = await window.Notification.requestPermission();
      updateDeviceNotifUI();
      if (result === 'granted') {
        await ensureWebPushSubscribed(false);
        showToast('Device alerts enabled! Calls and messages will pop up even when you are in another app.');
        await sendDeviceNotification({
          title: 'RDA L1 Portal · Device Alerts Active',
          body: 'You will now receive laptop/device notifications for incoming calls and messages.',
          tag: 'rda-test-enable'
        });
      } else {
        showToast('Notification permission was not granted.', true);
      }
    } catch {
      showToast('Could not enable browser notifications.', true);
    }
  }

  function stopNotifPolling() {
    if (state.notifTimer) {
      clearInterval(state.notifTimer);
      state.notifTimer = null;
    }
    if (state.msgTimer) {
      clearInterval(state.msgTimer);
      state.msgTimer = null;
    }
    if (pollWorker) {
      try {
        pollWorker.postMessage({ cmd: 'stop' });
        pollWorker.terminate();
      } catch {}
      pollWorker = null;
    }
    if (typeof stopCallPolling === 'function') stopCallPolling();
  }

  function startNotifPolling() {
    stopNotifPolling();
    if (typeof startCallPolling === 'function') startCallPolling();
    if (getDeviceNotifPermission() === 'granted') {
      ensureWebPushSubscribed(false);
    }
    if (typeof Worker !== 'undefined') {
      try {
        pollWorker = new Worker('/poll-worker.js');
        workerTickCount = 0;
        pollWorker.onmessage = () => {
          if (!state.token) return;
          workerTickCount += 1;
          if (typeof pollCallState === 'function') pollCallState();
          if (!els.viewMessages.classList.contains('hidden')) {
            loadMessageSummary(true);
            if (state.activeMessageStaffId) {
              loadActiveThreadMessages(true);
            }
          } else if (workerTickCount % 2 === 0) {
            loadMessageSummary(true);
          }
        };
        pollWorker.postMessage({ cmd: 'start', intervalMs: 2000 });
      } catch {
        pollWorker = null;
      }
    }
    state.msgTimer = setInterval(() => {
      if (!state.token) return;
      loadMessageSummary(true);
      if (!els.viewMessages.classList.contains('hidden') && state.activeMessageStaffId) {
        loadActiveThreadMessages(true);
      }
    }, 6000);
    state.notifTimer = setInterval(async () => {
      if (!state.token) return;
      loadNotifications(true);
      try {
        const me = await api('/api/auth/me');
        if (me && me.user) {
          const prevPerms = JSON.stringify(state.user && state.user.permissions);
          const nextPerms = JSON.stringify(me.user.permissions);
          state.user = me.user;
          if (prevPerms !== nextPerms) {
            updateUserUI();
            renderContractsGrid();
            renderContractorsList();
            if (!els.viewDashboard.classList.contains('hidden')) renderDashboard();
            if (!els.viewMessages.classList.contains('hidden')) openMessagesView(null, { skipHistory: true });
          }
        }
      } catch {
        // api() handles 401 automatically
      }
    }, 30000);
  }

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && state.token) {
        if (typeof pollCallState === 'function') pollCallState();
        loadMessageSummary(true);
      }
    });
  }

  async function handleNotifClick(notifId) {
    const item = (state.notifications || []).find((n) => n.id === notifId);
    if (!item) return;

    const readSet = getReadNotifSet();
    readSet.add(item.id);
    saveReadNotifSet(readSet);
    updateNotifBadges();
    renderNotifications();

    const act = item.action || {};
    if (act.type === 'none') {
      return;
    }
    if (!confirmDiscardIfDirty()) return;
    closeNotifDrawer();

    if (act.type === 'users') {
      if (state.user && state.user.role === 'admin') await openUsersView();
    } else if (act.type === 'messages') {
      await openMessagesView(act.partnerId || act.staffId || null);
    } else if (act.type === 'contract' && act.contractId) {
      if (hasPermission('canRead')) await openContractList(act.contractId);
    } else if (act.type === 'settings' && act.contractId) {
      state.activeContractId = act.contractId;
      state.activeContract = state.contracts.find((c) => c.id === act.contractId) || null;
      openSettings(act.contractId);
    } else if (act.type === 'contractor' && act.contractId && act.contractorId) {
      if (hasPermission('canRead')) {
        await loadContractWorkspace(act.contractId);
        openSummary(act.contractorId);
      }
    }
  }

  function resizeImageToDataUrl(file, maxSize = 256) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read image file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image file.'));
        img.onload = () => {
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function renderProfileView() {
    const user = state.user || {};
    const isEnv = user.source === 'env';
    const isAdmin = user.role === 'admin';
    const previewAvatar = state.profileDraftAvatar !== undefined ? state.profileDraftAvatar : user.avatarUrl || '';

    els.profileCardName.textContent = user.fullName || user.email || 'User';
    els.profileCardRole.textContent = user.designation || (isAdmin ? 'Administrator' : 'Staff Member');
    els.profileRoleBadge.textContent = isAdmin ? 'Admin' : 'Staff';
    els.profileStatusBadge.textContent = 'Approved';

    renderAvatarInto(els.profileAvatarPreview, {
      fullName: els.profileName.value || user.fullName,
      email: els.profileEmail.value || user.email,
      avatarUrl: previewAvatar
    });
    els.profileRemovePhotoBtn.classList.toggle('hidden', !previewAvatar || isEnv);
    els.profileUploadBtn.classList.toggle('hidden', isEnv);
    els.profileEnvNote.classList.toggle('hidden', !isEnv);

    els.profileName.disabled = isEnv;
    els.profileDesignation.disabled = isEnv;
    els.profileEmail.disabled = isEnv;
    els.profileSaveBtn.disabled = isEnv;

    if (els.profileRecoveryPanel) {
      els.profileRecoveryPanel.classList.toggle('hidden', isEnv);
    }
    if (els.profileSecurityPanel) {
      els.profileSecurityPanel.classList.toggle('hidden', isEnv);
    }
    if (els.recoveryStatusPill) {
      const hasKey = Boolean(user.hasRecoveryKey);
      els.recoveryStatusPill.textContent = hasKey ? 'Configured' : 'Not Set Yet';
      els.recoveryStatusPill.classList.toggle('status-pass', hasKey);
      els.recoveryStatusPill.classList.toggle('status-pending', !hasKey);
    }
    updateDeviceNotifUI();
  }

  function updateMessageBadges() {
    const unread = Number(state.unreadMessages || 0);
    const label = unread > 99 ? '99+' : String(unread);
    [els.sideMsgBadge, els.dashMsgBadge, els.mobMsgBadge].forEach((badge) => {
      if (!badge) return;
      badge.textContent = label;
      badge.classList.toggle('hidden', unread === 0);
    });
  }

  async function loadMessageSummary(silent = true, throwOnError = false) {
    if (!state.token) return;
    try {
      const res = await api('/api/messages/threads');
      const prevUnread = Number(state.unreadMessages || 0);
      const nextThreads = res.threads || [];
      const myId = state.user ? String(state.user.id || '') : '';

      if (msgSummaryInitialized) {
        for (const t of nextThreads) {
          const pid = String(t.partnerId || t.staffId || '');
          const stamp = `${Number(t.unreadCount || 0)}:${String(t.lastTimestamp || '')}`;
          const prevStamp = seenMsgThreadStamp.get(pid);
          if (
            Number(t.unreadCount || 0) > 0 &&
            t.lastSenderId &&
            String(t.lastSenderId) !== myId &&
            prevStamp !== stamp
          ) {
            const pageHidden = typeof document.hidden === 'boolean' ? document.hidden : false;
            const notFocused = typeof document.hasFocus === 'function' ? !document.hasFocus() : false;
            const notViewingThisThread =
              els.viewMessages.classList.contains('hidden') || String(state.activeMessageStaffId || '') !== pid;
            if (pageHidden || notFocused || notViewingThisThread) {
              playMessageChime();
              sendDeviceNotification({
                title: `💬 Message from ${t.title || 'Team Member'}`,
                body: t.lastMessage || 'Sent you a message.',
                tag: `msg-${pid}`,
                partnerId: pid,
                kind: 'message'
              });
            }
          }
          seenMsgThreadStamp.set(pid, stamp);
        }
      } else {
        for (const t of nextThreads) {
          const pid = String(t.partnerId || t.staffId || '');
          seenMsgThreadStamp.set(pid, `${Number(t.unreadCount || 0)}:${String(t.lastTimestamp || '')}`);
        }
        msgSummaryInitialized = true;
      }

      state.messageThreads = nextThreads;
      state.unreadMessages = Number(res.totalUnread || 0);
      updateMessageBadges();
      if (!els.viewMessages.classList.contains('hidden')) {
        renderMessageThreads();
        if (state.activeMessageStaffId) {
          renderChatThreadHeader();
        }
      }
      if (!silent && prevUnread < state.unreadMessages) {
        showToast('💬 You have a new message.');
      }
    } catch (err) {
      if (throwOnError) throw err;
    }
  }

  function renderMessageThreads() {
    els.messagesShell.classList.remove('single-pane');
    els.messagesThreadsPane.classList.remove('hidden');

    const q = (els.messagesSearch.value || '').trim().toLowerCase();
    const filtered = (state.messageThreads || []).filter((t) => {
      if (!q) return true;
      return (
        String(t.title || '').toLowerCase().includes(q) ||
        String(t.subtitle || '').toLowerCase().includes(q) ||
        String(t.role || '').toLowerCase().includes(q)
      );
    });

    if (filtered.length === 0) {
      els.messagesThreadsList.classList.add('hidden');
      els.messagesThreadsEmpty.classList.remove('hidden');
      els.messagesThreadsList.innerHTML = '';
      return;
    }

    els.messagesThreadsList.classList.remove('hidden');
    els.messagesThreadsEmpty.classList.add('hidden');

    const myId = state.user ? state.user.id : '';
    els.messagesThreadsList.innerHTML = filtered
      .map((t) => {
        const pid = t.partnerId || t.staffId;
        const active = pid === state.activeMessageStaffId;
        const avatarHtml = t.avatarUrl && t.avatarUrl.startsWith('data:image/')
          ? `<img src="${escapeHtml(t.avatarUrl)}" alt="" />`
          : escapeHtml(getUserInitials(t.title, t.subtitle));
        const preview = t.lastMessage
          ? `${t.lastSenderId === myId ? 'You: ' : ''}${t.lastMessage}`
          : t.subtitle || 'Start a conversation';
        const tp = t.permissions || {};
        let roleTag = t.role === 'admin'
          ? '<span class="msg-role-tag msg-role-admin">Admin</span>'
          : '<span class="msg-role-tag msg-role-staff">Staff</span>';
        if (t.role === 'staff' && tp.canMessageAdmin === false && tp.canMessageStaff === false) {
          roleTag = '<span class="msg-role-tag perm-delete">Blocked</span>';
        } else if (t.role === 'staff' && tp.canMessageStaff === false) {
          roleTag = '<span class="msg-role-tag perm-none">No Peer</span>';
        }
        return `
          <button type="button" class="msg-thread-btn ${active ? 'active' : ''}" data-thread-staff-id="${escapeHtml(pid)}">
            <span class="msg-thread-avatar-wrap">
              <span class="msg-thread-avatar">${avatarHtml}</span>
              ${t.isOnline ? '<span class="msg-thread-online-dot" title="Online" aria-label="Online"></span>' : ''}
            </span>
            <span class="msg-thread-info">
              <span class="msg-thread-top">
                <span class="msg-thread-name">${escapeHtml(t.title)}</span>
                ${t.unreadCount > 0 ? `<span class="msg-thread-unread">${t.unreadCount}</span>` : roleTag}
              </span>
              <span class="msg-thread-preview">${
                t.isTyping
                  ? '<span class="msg-thread-typing">✍️ Typing...</span>'
                  : escapeHtml(preview)
              }</span>
            </span>
          </button>
        `;
      })
      .join('');
  }

  function renderQuickChips() {
    if (!els.chatQuickChips) return;
    const isAdmin = Boolean(state.user && state.user.role === 'admin');
    const thread = (state.messageThreads || []).find((t) => (t.partnerId || t.staffId) === state.activeMessageStaffId);
    if (!thread || thread.canSend === false) {
      els.chatQuickChips.classList.add('hidden');
      els.chatQuickChips.innerHTML = '';
      return;
    }
    let chips;
    if (isAdmin) {
      chips = ['Permissions updated — please refresh.', 'Approved! You can access it now.', 'Checking on this now.'];
    } else if (thread.role === 'admin') {
      chips = ['Please grant me Read access.', 'Please grant me Edit permission.', 'Need help with L1 evaluation.'];
    } else {
      chips = ['Hi! Can you check this contract?', 'Please verify the CIDA details.', 'Thank you!'];
    }
    els.chatQuickChips.classList.remove('hidden');
    els.chatQuickChips.innerHTML = chips
      .map((txt) => `<button type="button" class="chat-quick-chip" data-quick-msg="${escapeHtml(txt)}">${escapeHtml(txt)}</button>`)
      .join('');
  }

  function renderChatThreadHeader() {
    const isAdmin = Boolean(state.user && state.user.role === 'admin');
    const thread = (state.messageThreads || []).find((t) => (t.partnerId || t.staffId) === state.activeMessageStaffId);
    if (!thread) {
      els.chatPartnerAvatar.textContent = '💬';
      if (els.chatOnlineDot) {
        els.chatOnlineDot.classList.add('hidden');
      }
      els.chatPartnerName.textContent = 'Select a Team Member';
      els.chatPartnerSub.textContent = 'Choose Admin or a Staff colleague on the left to chat.';
      if (els.chatTypingIndicator) els.chatTypingIndicator.classList.add('hidden');
      els.chatForm.classList.add('hidden');
      if (els.chatCallBtn) els.chatCallBtn.classList.add('hidden');
      if (els.chatClearBtn) els.chatClearBtn.classList.add('hidden');
      if (els.chatReadonlyNotice) els.chatReadonlyNotice.classList.add('hidden');
      if (els.chatPermControls) els.chatPermControls.classList.add('hidden');
      renderQuickChips();
      return;
    }

    renderAvatarInto(els.chatPartnerAvatar, {
      fullName: thread.title,
      email: thread.subtitle,
      avatarUrl: thread.avatarUrl
    });
    if (els.chatOnlineDot) {
      const isOnline = Boolean(thread.isOnline);
      els.chatOnlineDot.classList.toggle('hidden', !isOnline);
      els.chatOnlineDot.title = isOnline ? 'Online' : 'Offline';
    }
    els.chatPartnerName.textContent = thread.title;
    const isPartnerTyping = Boolean(state.activePartnerTyping || thread.isTyping);
    if (isPartnerTyping) {
      els.chatPartnerSub.innerHTML = '<span class="chat-typing-sub">✍️ Typing...</span>';
    } else {
      els.chatPartnerSub.textContent = thread.subtitle || (thread.role === 'admin' ? 'Portal Admin' : 'Staff Member');
    }
    if (els.chatTypingIndicator && els.chatTypingText) {
      els.chatTypingIndicator.classList.toggle('hidden', !isPartnerTyping);
      els.chatTypingText.textContent = `${thread.title} is typing...`;
    }
    const canSendHere = thread.canSend !== false;
    els.chatInput.placeholder = `Message ${thread.title}...`;
    els.chatForm.classList.toggle('hidden', !canSendHere);
    if (els.chatCallBtn) {
      els.chatCallBtn.classList.toggle('hidden', !canSendHere);
    }
    if (els.chatClearBtn) {
      els.chatClearBtn.classList.toggle('hidden', (state.activeMessages || []).length === 0);
    }
    if (els.chatReadonlyNotice) {
      els.chatReadonlyNotice.classList.toggle('hidden', canSendHere);
    }

    if (els.chatPermControls) {
      const showPerms = isAdmin && thread.role !== 'admin';
      els.chatPermControls.classList.toggle('hidden', !showPerms);
      if (showPerms) {
        const tp = thread.permissions || {};
        els.chatToggleMsgAdmin.checked = tp.canMessageAdmin !== false;
        els.chatToggleMsgStaff.checked = tp.canMessageStaff !== false;
      }
    }
    renderQuickChips();
  }

  function formatCallDateTime(ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return '—';
    const dayStr = formatLocalDateDMY(d);
    const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    return `${dayStr}, ${timeStr}`;
  }

  function formatCallShortTime(ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function formatCallDurationHuman(seconds) {
    const total = Math.max(0, Math.round(Number(seconds) || 0));
    const hrs = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
    if (mins > 0) return `${mins}m ${secs}s`;
    return `${secs}s`;
  }

  function getCallDisplayMeta(c, myId) {
    const isOutgoing = String(c.callerId) === String(myId);
    const partnerId = isOutgoing ? c.calleeId : c.callerId;
    const partnerName = (isOutgoing ? c.calleeName : c.callerName) || 'Team Member';
    const partnerDesignation = (isOutgoing ? c.calleeDesignation : c.callerDesignation) || '';
    const partnerRole = (isOutgoing ? c.calleeRole : c.callerRole) || 'staff';
    const wasAnswered = Boolean(c.wasAnswered);
    const reason = c.endReason || 'ended';

    let statusKey = 'ended';
    let statusLabel = 'Answered';
    let statusPillClass = 'pill-ok';
    let icon = isOutgoing ? '📤' : '📥';
    let dirClass = isOutgoing ? 'outgoing' : 'incoming';

    if (wasAnswered) {
      statusKey = 'answered';
      statusLabel = 'Answered';
      statusPillClass = 'pill-ok';
    } else if (reason === 'declined') {
      statusKey = 'declined';
      statusLabel = 'Declined';
      statusPillClass = 'pill-warn';
      icon = '✕';
      dirClass = 'declined';
    } else {
      statusKey = 'missed';
      statusLabel = isOutgoing ? 'No Answer' : 'Missed';
      statusPillClass = 'pill-bad';
      icon = '📵';
      dirClass = 'missed';
    }

    const titleText = isOutgoing ? `Outgoing Call` : `Incoming Call`;
    const durationText = wasAnswered
      ? formatCallDurationHuman(c.durationSeconds)
      : `0s (${statusLabel})`;

    return {
      isOutgoing,
      partnerId,
      partnerName,
      partnerDesignation,
      partnerRole,
      wasAnswered,
      reason,
      statusKey,
      statusLabel,
      statusPillClass,
      icon,
      dirClass,
      titleText,
      durationText
    };
  }

  function switchMessagesSubView(subView = 'chats') {
    const next = subView === 'calls' ? 'calls' : 'chats';
    state.messagesSubView = next;
    if (els.messagesShell) {
      els.messagesShell.classList.toggle('hidden', next !== 'chats');
    }
    if (els.messagesCallHistoryPanel) {
      els.messagesCallHistoryPanel.classList.toggle('hidden', next !== 'calls');
    }
    if (els.messagesTabChats) {
      els.messagesTabChats.classList.toggle('active', next === 'chats');
      els.messagesTabChats.setAttribute('aria-selected', next === 'chats' ? 'true' : 'false');
    }
    if (els.messagesTabCalls) {
      els.messagesTabCalls.classList.toggle('active', next === 'calls');
      els.messagesTabCalls.setAttribute('aria-selected', next === 'calls' ? 'true' : 'false');
    }
    if (next === 'calls') {
      setMobileChatOpen(false);
      loadCallHistory(false);
    }
  }

  function renderCallHistory() {
    if (!els.callHistoryList || !els.callHistoryEmpty) return;
    const allCalls = state.callHistory || [];
    if (els.callHistoryCount) {
      els.callHistoryCount.textContent = String(allCalls.length);
      els.callHistoryCount.classList.toggle('hidden', allCalls.length === 0);
    }
    if (els.callHistoryClearBtn) {
      els.callHistoryClearBtn.classList.toggle('hidden', allCalls.length === 0);
    }

    const myId = state.user ? state.user.id : '';
    const filter = state.callHistoryFilter || 'all';
    const q = (els.callHistorySearch ? els.callHistorySearch.value : '').trim().toLowerCase();

    const filtered = allCalls.filter((c) => {
      const meta = getCallDisplayMeta(c, myId);
      if (filter === 'answered' && !meta.wasAnswered) return false;
      if (filter === 'missed' && meta.statusKey !== 'missed') return false;
      if (filter === 'declined' && meta.statusKey !== 'declined') return false;
      if (q) {
        const hay = `${meta.partnerName} ${meta.partnerDesignation} ${meta.statusLabel} ${meta.titleText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (els.callHistorySummary) {
      const answeredCalls = allCalls.filter((c) => Boolean(c.wasAnswered));
      const totalTalkSec = answeredCalls.reduce((sum, c) => sum + (Number(c.durationSeconds) || 0), 0);
      els.callHistorySummary.textContent = `${allCalls.length} total call${allCalls.length === 1 ? '' : 's'} · ${answeredCalls.length} answered · Total talk time: ${formatCallDurationHuman(totalTalkSec)}`;
    }

    if (filtered.length === 0) {
      els.callHistoryList.classList.add('hidden');
      els.callHistoryEmpty.classList.remove('hidden');
      els.callHistoryList.innerHTML = '';
      return;
    }

    els.callHistoryList.classList.remove('hidden');
    els.callHistoryEmpty.classList.add('hidden');

    const rowsHtml = filtered
      .map((c) => {
        const meta = getCallDisplayMeta(c, myId);
        const threadMatch = (state.messageThreads || []).find((t) => (t.partnerId || t.staffId) === meta.partnerId);
        const canCallBack = Boolean(threadMatch && threadMatch.canSend !== false);
        const roleSub = meta.partnerDesignation
          ? `${meta.partnerRole === 'admin' ? 'Admin' : 'Staff'} · ${meta.partnerDesignation}`
          : meta.partnerRole === 'admin'
            ? 'Portal Admin'
            : 'Staff Member';
        const partnerAvatar =
          (meta.isOutgoing ? c.calleeAvatarUrl : c.callerAvatarUrl) || findUserAvatar(meta.partnerId);
        const avatarInner = buildAvatarInnerHtml(partnerAvatar, meta.partnerName, meta.roleSub || meta.partnerName);
        return `
          <tr>
            <td data-label="Contact">
              <div class="call-history-person">
                <span class="call-avatar-wrap">
                  <span class="user-avatar-sm">${avatarInner}</span>
                  <span class="call-dir-badge" title="${escapeHtml(meta.titleText)}">${meta.icon}</span>
                </span>
                <div>
                  <div class="call-person-name">${escapeHtml(meta.partnerName)}</div>
                  <div class="call-person-sub">${escapeHtml(meta.titleText)} · ${escapeHtml(roleSub)}</div>
                </div>
              </div>
            </td>
            <td data-label="Status"><span class="pill ${escapeHtml(meta.statusPillClass)}">${escapeHtml(meta.statusLabel)}</span></td>
            <td data-label="Started">${escapeHtml(formatCallDateTime(c.startedAt))}</td>
            <td data-label="Ended">${escapeHtml(formatCallDateTime(c.endedAt))}</td>
            <td data-label="Duration" class="call-duration-cell ${meta.wasAnswered ? '' : 'muted'}">${escapeHtml(meta.durationText)}</td>
            <td data-label="Actions">
              <div class="call-history-actions">
                <button type="button" class="btn btn-sm btn-secondary" data-call-open-chat="${escapeHtml(meta.partnerId)}">💬 Chat</button>
                ${canCallBack ? `<button type="button" class="btn btn-sm chat-call-btn" data-call-back-id="${escapeHtml(meta.partnerId)}">📞 Call</button>` : ''}
                <button type="button" class="call-del-btn" data-delete-call-id="${escapeHtml(c.callId || c.id)}" title="Delete call record" aria-label="Delete call record">🗑</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    els.callHistoryList.innerHTML = `
      <table class="call-history-table">
        <thead>
          <tr>
            <th>Contact &amp; Direction</th>
            <th>Status</th>
            <th>Call Started</th>
            <th>Call Ended</th>
            <th>Talk Duration</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
  }

  async function loadCallHistory(silent = true) {
    if (!state.token) return;
    try {
      const res = await api('/api/calls/history');
      state.callHistory = res.calls || [];
      renderCallHistory();
    } catch (err) {
      if (!silent && err.message !== 'Authentication required') {
        showToast(err.message || 'Could not load call history.', true);
      }
    }
  }

  function formatChatDay(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    const today = new Date();
    const yest = new Date(today);
    yest.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === yest.toDateString()) return 'Yesterday';
    return formatLocalDateDMY(d);
  }

  function renderChatMessages() {
    const msgs = state.activeMessages || [];
    const calls = state.activeThreadCalls || [];
    const myId = state.user ? state.user.id : '';

    if (msgs.length === 0 && calls.length === 0) {
      els.chatThreadBody.classList.add('hidden');
      els.chatEmpty.classList.remove('hidden');
      els.chatThreadBody.innerHTML = '';
      return;
    }

    els.chatThreadBody.classList.remove('hidden');
    els.chatEmpty.classList.add('hidden');

    const timeline = [
      ...msgs.map((m) => ({
        kind: 'msg',
        ts: new Date(m.createdAt || 0).getTime(),
        data: m
      })),
      ...calls.map((c) => ({
        kind: 'call',
        ts: new Date(c.startedAt || 0).getTime(),
        data: c
      }))
    ].sort((a, b) => a.ts - b.ts);

    let lastDay = '';
    const htmlParts = [];
    for (const entry of timeline) {
      if (entry.kind === 'call') {
        const c = entry.data;
        const dayLabel = formatChatDay(c.startedAt);
        if (dayLabel && dayLabel !== lastDay) {
          lastDay = dayLabel;
          htmlParts.push(`<div class="chat-date-divider">${escapeHtml(dayLabel)}</div>`);
        }
        const meta = getCallDisplayMeta(c, myId);
        const callRecId = c.callId || c.id;
        htmlParts.push(`
          <div class="chat-call-event-card ${escapeHtml(meta.dirClass)}">
            <div class="chat-call-event-top">
              <span>${meta.icon} ${escapeHtml(meta.titleText)}</span>
              <span class="chat-call-event-head-right">
                <span class="pill ${escapeHtml(meta.statusPillClass)}">${escapeHtml(meta.statusLabel)}</span>
                <button type="button" class="chat-msg-del-btn" data-delete-call-id="${escapeHtml(callRecId)}" title="Delete call record" aria-label="Delete call record">🗑</button>
              </span>
            </div>
            <div class="chat-call-event-times">
              <span><strong>Started:</strong> ${escapeHtml(formatCallShortTime(c.startedAt))}</span>
              <span><strong>Ended:</strong> ${escapeHtml(formatCallShortTime(c.endedAt))}</span>
            </div>
            <div class="chat-call-event-duration">
              ⏱ Talk Duration: ${escapeHtml(meta.durationText)}
            </div>
          </div>
        `);
        continue;
      }

      const m = entry.data;
      const dayLabel = formatChatDay(m.createdAt);
      if (dayLabel && dayLabel !== lastDay) {
        lastDay = dayLabel;
        htmlParts.push(`<div class="chat-date-divider">${escapeHtml(dayLabel)}</div>`);
      }
      const mine = m.senderId === myId;
      const canDelete = mine || (state.user && state.user.role === 'admin');
      const timeStr = m.createdAt ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
      const who = mine ? 'You' : m.senderName || (m.senderRole === 'admin' ? 'Admin' : 'Staff');
      const isReadByOther = Boolean(m.readByRecipient);
      const receiptHtml = mine
        ? `<span class="chat-receipt">${isReadByOther ? '✓✓ Read' : '✓ Sent'}</span>`
        : '';
      const delBtnHtml = canDelete
        ? `<button type="button" class="chat-msg-del-btn" data-delete-msg-id="${escapeHtml(m.id)}" title="Delete message" aria-label="Delete message">🗑</button>`
        : '';
      const validAudioSrc =
        m.audioData && /^data:audio\/[a-z0-9.+-]+(?:;[^,]*)?;base64,[A-Za-z0-9+/=]+$/i.test(String(m.audioData))
          ? String(m.audioData)
          : '';
      const validAttachMatch = m.attachmentData
        ? String(m.attachmentData).match(/^data:(image\/(?:png|jpeg|jpg|webp|gif)|application\/pdf);base64,[A-Za-z0-9+/=]+$/i)
        : null;
      const validAttachSrc = validAttachMatch ? String(m.attachmentData) : '';
      const attachMime = validAttachMatch ? validAttachMatch[1].toLowerCase() : '';
      const attachName = m.attachmentName || (attachMime === 'application/pdf' ? 'document.pdf' : 'photo.jpg');
      const attachSizeLabel = formatBytesHuman(m.attachmentSize);

      const attachHtml = validAttachSrc
        ? attachMime.startsWith('image/')
          ? `
            <div class="chat-img-wrap">
              <img class="chat-img-thumb" src="${escapeHtml(validAttachSrc)}" data-lightbox-msg-id="${escapeHtml(m.id)}" alt="${escapeHtml(attachName)}" />
              <div class="chat-img-actions">
                <span>📷 ${escapeHtml(attachName)}${attachSizeLabel ? ` (${escapeHtml(attachSizeLabel)})` : ''}</span>
                <a href="${escapeHtml(validAttachSrc)}" download="${escapeHtml(attachName)}">⬇ Save</a>
              </div>
            </div>
          `
          : `
            <div class="chat-pdf-card">
              <span class="chat-pdf-icon" aria-hidden="true">📄</span>
              <div class="chat-pdf-meta">
                <div class="chat-pdf-name" title="${escapeHtml(attachName)}">${escapeHtml(attachName)}</div>
                <div class="chat-pdf-size">PDF Document${attachSizeLabel ? ` · ${escapeHtml(attachSizeLabel)}` : ''}</div>
                <div class="chat-pdf-actions">
                  <button type="button" class="btn btn-sm btn-secondary chat-pdf-btn" data-open-pdf-msg-id="${escapeHtml(m.id)}">👁 Open PDF</button>
                  <a class="btn btn-sm btn-secondary chat-pdf-btn" href="${escapeHtml(validAttachSrc)}" download="${escapeHtml(attachName)}">⬇ Download</a>
                </div>
              </div>
            </div>
          `
        : '';

      let bubbleBodyHtml = '';
      if (validAudioSrc) {
        const durSec = Number(m.audioDuration || 0);
        const durLabel = durSec > 0 ? `${Math.floor(durSec / 60)}:${String(Math.round(durSec % 60)).padStart(2, '0')}` : '';
        bubbleBodyHtml = `
          <div class="chat-voice-wrap">
            <div class="chat-voice-top">🎤 Voice message${durLabel ? ` · ${escapeHtml(durLabel)}` : ''}</div>
            <audio class="chat-audio-player" controls preload="metadata" src="${escapeHtml(validAudioSrc)}"></audio>
            ${attachHtml}
            ${m.text ? `<div class="chat-voice-caption">${escapeHtml(m.text)}</div>` : ''}
          </div>
        `;
      } else if (attachHtml) {
        bubbleBodyHtml = `
          ${attachHtml}
          ${m.text ? `<div class="chat-voice-caption">${escapeHtml(m.text)}</div>` : ''}
        `;
      } else {
        bubbleBodyHtml = escapeHtml(m.text);
      }
      const partnerAvatar = !mine ? findUserAvatar(m.senderId) : '';
      const senderAvatarHtml = !mine
        ? `<span class="chat-msg-avatar">${buildAvatarInnerHtml(partnerAvatar, who, '')}</span>`
        : '';
      htmlParts.push(`
        <div class="chat-msg-row ${mine ? 'mine' : 'theirs'}">
          <div class="chat-msg-line">
            ${senderAvatarHtml}
            <div class="chat-msg-bubble">${bubbleBodyHtml}</div>
          </div>
          <div class="chat-msg-meta">${escapeHtml(who)}${timeStr ? ` · ${escapeHtml(timeStr)}` : ''} ${receiptHtml} ${delBtnHtml}</div>
        </div>
      `);
    }
    els.chatThreadBody.innerHTML = htmlParts.join('');
    els.chatThreadBody.scrollTop = els.chatThreadBody.scrollHeight;
  }

  function formatBytesHuman(bytes) {
    const n = Number(bytes || 0);
    if (!Number.isFinite(n) || n <= 0) return '';
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  function dataUrlToBlob(dataUrl) {
    const parts = String(dataUrl || '').split(',');
    if (parts.length !== 2) return null;
    const mimeMatch = parts[0].match(/^data:([^;]+);base64$/i);
    if (!mimeMatch) return null;
    const binary = atob(parts[1]);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeMatch[1] });
  }

  async function loadActiveThreadMessages(silent = false) {
    if (!state.activeMessageStaffId) {
      state.activeMessages = [];
      state.activeThreadCalls = [];
      state.activePartnerTyping = false;
      renderChatThreadHeader();
      renderChatMessages();
      return;
    }
    try {
      const pid = encodeURIComponent(state.activeMessageStaffId);
      const [res, callRes] = await Promise.all([
        api(`/api/messages/thread/${pid}`),
        api(`/api/calls/history?partnerId=${pid}`).catch(() => ({ calls: [] }))
      ]);
      const nextMsgs = res.messages || [];
      const nextCalls = (callRes && callRes.calls) || [];
      state.activePartnerTyping = Boolean(res.partnerTyping);
      const prevSig = `${(state.activeMessages || []).map((m) => `${m.id}:${Boolean(m.readByRecipient)}`).join('|')}#${(state.activeThreadCalls || []).map((c) => `${c.id}:${c.endedAt}`).join('|')}`;
      const nextSig = `${nextMsgs.map((m) => `${m.id}:${Boolean(m.readByRecipient)}`).join('|')}#${nextCalls.map((c) => `${c.id}:${c.endedAt}`).join('|')}`;
      state.activeMessages = nextMsgs;
      state.activeThreadCalls = nextCalls;
      renderChatThreadHeader();
      if (!silent || prevSig !== nextSig) {
        renderChatMessages();
      }
      await loadMessageSummary(true);
      loadNotifications(true);
    } catch (err) {
      if (!silent && err.message !== 'Authentication required') {
        showToast(err.message, true);
      }
    }
  }

  async function openMessagesView(targetPartnerId = null, options = {}) {
    els.messagesPageTitle.textContent = 'Team Messages';
    els.messagesPageSub.textContent = 'Chat directly with Admin or other Staff members.';

    switchView('messages', options);
    const targetSubView = options.tab || (options.skipHistory ? state.messagesSubView : 'chats');
    switchMessagesSubView(targetSubView);
    await Promise.all([loadMessageSummary(true), loadCallHistory(true)]);
    renderCallHistory();

    if (targetPartnerId && state.messageThreads.some((t) => (t.partnerId || t.staffId) === targetPartnerId)) {
      state.activeMessageStaffId = targetPartnerId;
      if (targetSubView === 'chats') setMobileChatOpen(true);
    } else if (
      !state.activeMessageStaffId ||
      !state.messageThreads.some((t) => (t.partnerId || t.staffId) === state.activeMessageStaffId)
    ) {
      const first = state.messageThreads[0];
      state.activeMessageStaffId = first ? first.partnerId || first.staffId : null;
      if (!options.skipHistory) setMobileChatOpen(false);
    } else if (!options.skipHistory) {
      setMobileChatOpen(false);
    }

    renderMessageThreads();
    await loadActiveThreadMessages();
  }

  function openProfileView(options = {}) {
    const user = state.user || {};
    state.profileDraftAvatar = user.avatarUrl || '';
    els.profileError.classList.add('hidden');
    els.pwChangeError.classList.add('hidden');
    els.pwChangeSuccess.classList.add('hidden');
    els.recoveryGenerateError.classList.add('hidden');
    els.passwordChangeForm.reset();
    els.recoveryGenerateForm.reset();
    els.profileName.value = user.fullName || '';
    els.profileDesignation.value = user.designation || '';
    els.profileEmail.value = user.email || '';
    renderProfileView();
    switchView('profile', options);
  }

  async function openUsersView(options = {}) {
    if (!state.user || state.user.role !== 'admin') {
      switchView('contracts', { replace: true });
      return;
    }
    switchView('users', options);
    await loadAdminUsers();
  }

  function renderAuditTrail() {
    if (!els.auditList || !els.auditEmpty) return;
    document.querySelectorAll('[data-audit-action]').forEach((btn) => {
      const active = btn.dataset.auditAction === (state.auditActionFilter || 'all');
      btn.classList.toggle('btn-primary', active);
      btn.classList.toggle('btn-secondary', !active);
    });
    document.querySelectorAll('[data-audit-type]').forEach((btn) => {
      const active = btn.dataset.auditType === (state.auditTypeFilter || 'all');
      btn.classList.toggle('btn-primary', active);
      btn.classList.toggle('btn-secondary', !active);
    });

    const q = (els.auditSearchInput ? els.auditSearchInput.value : '').trim().toLowerCase();
    const filtered = (state.auditLogs || []).filter((log) => {
      if (state.auditActionFilter !== 'all' && log.action !== state.auditActionFilter) return false;
      if (state.auditTypeFilter !== 'all' && log.entityType !== state.auditTypeFilter) return false;
      if (q) {
        const base = `${log.actorName} ${log.actorEmail} ${log.contractNumber} ${log.entityLabel} ${log.summary}`.toLowerCase();
        const inChanges = (log.changes || []).some((ch) =>
          `${ch.label} ${ch.oldValue} ${ch.newValue}`.toLowerCase().includes(q)
        );
        if (!base.includes(q) && !inChanges) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      els.auditList.classList.add('hidden');
      els.auditEmpty.classList.remove('hidden');
      els.auditList.innerHTML = '';
      return;
    }

    els.auditList.classList.remove('hidden');
    els.auditEmpty.classList.add('hidden');

    els.auditList.innerHTML = filtered
      .map((log) => {
        const actLabel = log.action === 'delete' ? 'Deleted' : log.action === 'create' ? 'Created' : 'Edited';
        const actPill = log.action === 'delete' ? 'pill-fail' : log.action === 'create' ? 'pill-pass' : 'pill-warn';
        const typeLabel = log.entityType === 'contract' ? 'Contract' : 'Contractor';
        const whenStr = formatCallDateTime(log.createdAt);
        const roleTag = log.actorRole === 'admin' ? 'Admin' : 'Staff';
        const rowsHtml = (log.changes || [])
          .map(
            (ch) => `
              <tr>
                <td>${ch.row ? `<span class="compare-row-tag">Row ${ch.row}</span>` : ''}${escapeHtml(ch.label)}</td>
                <td><span class="audit-val-old">${escapeHtml(ch.oldValue || '—')}</span></td>
                <td>→</td>
                <td><span class="audit-val-new">${escapeHtml(ch.newValue || '—')}</span></td>
              </tr>
            `
          )
          .join('');

        return `
          <div class="audit-card act-${escapeHtml(log.action)}">
            <div class="audit-card-head">
              <div>
                <div class="audit-card-title-row">
                  <span class="pill ${actPill}">${escapeHtml(actLabel)}</span>
                  <span class="pill pill-neutral">${escapeHtml(typeLabel)}</span>
                  <span class="audit-card-summary">${escapeHtml(log.summary || log.entityLabel)}</span>
                </div>
              </div>
              <div class="audit-card-meta">
                <span>👤 <strong>${escapeHtml(log.actorName || log.actorEmail || 'System')}</strong> (${roleTag})</span>
                <span>🕒 ${escapeHtml(whenStr)}</span>
              </div>
            </div>
            ${
              rowsHtml
                ? `
                  <div class="audit-changes-wrap">
                    <table class="audit-diff-table">
                      <thead>
                        <tr>
                          <th style="width:36%;">Field Changed</th>
                          <th style="width:28%;">Old Value</th>
                          <th style="width:28px;"></th>
                          <th style="width:32%;">New Value</th>
                        </tr>
                      </thead>
                      <tbody>${rowsHtml}</tbody>
                    </table>
                  </div>
                `
                : ''
            }
          </div>
        `;
      })
      .join('');
  }

  async function loadAuditTrail(silent = false) {
    if (!state.user || state.user.role !== 'admin') return;
    try {
      const res = await api('/api/admin/audit-logs?limit=300');
      state.auditLogs = res.logs || [];
      renderAuditTrail();
    } catch (err) {
      if (!silent) showToast(err.message || 'Could not load audit trail.', true);
    }
  }

  async function openAuditView(options = {}) {
    if (!state.user || state.user.role !== 'admin') {
      switchView('dashboard', { replace: true });
      return;
    }
    switchView('audit', options);
    await loadAuditTrail(false);
  }

  async function applyRouteFromHash() {
    const raw = (window.location.hash || '').replace(/^#/, '');
    if (!raw || raw === 'dashboard' || raw === 'home' || raw === 'login' || raw === 'register' || raw === 'setup') {
      await openDashboard({ skipHistory: true });
      return;
    }

    if (raw === 'contracts') {
      state.activeContractId = null;
      state.activeContract = null;
      switchView('contracts', { skipHistory: true });
      return;
    }

    if (raw === 'profile') {
      openProfileView({ skipHistory: true });
      return;
    }

    if (raw === 'messages') {
      await openMessagesView(null, { skipHistory: true });
      return;
    }

    if (raw === 'users') {
      if (state.user && state.user.role === 'admin') {
        await openUsersView({ skipHistory: true });
      } else {
        switchView('contracts', { replace: true });
      }
      return;
    }

    if (raw === 'audit') {
      if (state.user && state.user.role === 'admin') {
        await openAuditView({ skipHistory: true });
      } else {
        await openDashboard({ replace: true });
      }
      return;
    }

    if (raw === 'contracts/new') {
      state.activeContractId = null;
      state.activeContract = null;
      openSettings(null, { skipHistory: true });
      return;
    }

    const contractMatch = raw.match(/^contract\/([^/]+)(?:\/(.*))?$/);
    if (contractMatch) {
      const contractId = decodeURIComponent(contractMatch[1]);
      const rest = contractMatch[2] || 'list';

      const exists = state.contracts.some((c) => c.id === contractId);
      if (!exists) {
        switchView('contracts', { replace: true });
        return;
      }

      if (state.activeContractId !== contractId) {
        await loadContractWorkspace(contractId);
      }

      if (rest === 'list') {
        switchView('list', { skipHistory: true });
        return;
      }
      if (rest === 'compare') {
        openCompareView({ skipHistory: true });
        return;
      }
      if (rest === 'settings') {
        openSettings(contractId, { skipHistory: true });
        return;
      }
      if (rest.startsWith('summary/')) {
        const id = decodeURIComponent(rest.slice('summary/'.length));
        if (state.contractors.some((c) => c.id === id)) {
          openSummary(id, { skipHistory: true });
        } else {
          switchView('list', { replace: true });
        }
        return;
      }
      const newMatch = rest.match(/^new(?:\/section\/(\d+))?$/);
      if (newMatch) {
        const idx = Math.max(0, Math.min(SECTIONS.length - 1, (Number(newMatch[1]) || 1) - 1));
        if (state.currentRouteMode !== `new:${contractId}`) {
          state.editingId = null;
          state.matchedCidaProfile = null;
          state.duplicateInCurrentContract = null;
          state.formData = createEmptyFormData();
          state.currentRouteMode = `new:${contractId}`;
          loadKnownCidaProfiles().then(() => {
            if (!els.viewForm.classList.contains('hidden')) renderCidaDatalist();
          });
        }
        state.activeSectionIndex = idx;
        els.formPageTitle.textContent = 'Add New Contractor';
        state.contractorDocs = [];
        state.contractorDocsContractorId = null;
        renderForm();
        switchView('form', { skipHistory: true });
        renderContractorDocsPanels();
        return;
      }
      const editMatch = rest.match(/^edit\/([^/]+)(?:\/section\/(\d+))?$/);
      if (editMatch) {
        const id = decodeURIComponent(editMatch[1]);
        const idx = Math.max(0, Math.min(SECTIONS.length - 1, (Number(editMatch[2]) || 1) - 1));
        const found = state.contractors.find((c) => c.id === id);
        if (!found) {
          switchView('list', { replace: true });
          return;
        }
        if (state.currentRouteMode !== `edit:${contractId}:${id}`) {
          state.editingId = id;
          const copy = createEmptyFormData();
          Object.assign(copy, found);
          copy.comments = Object.assign({}, found.comments || {});
          copy.flags = Object.assign({}, found.flags || {});
          state.formData = copy;
          state.currentRouteMode = `edit:${contractId}:${id}`;
        }
        state.activeSectionIndex = idx;
        els.formPageTitle.textContent = `Edit: ${found.bidderName}`;
        renderForm();
        switchView('form', { skipHistory: true });
        loadContractorDocuments(contractId, id);
        return;
      }

      switchView('list', { replace: true });
      return;
    }

    await openDashboard({ replace: true });
  }

  async function enterAuthenticatedApp(forceDashboard = false) {
    resetWorkspaceDom();
    showApp();
    if (hasPermission('canRead')) {
      try {
        await loadContracts();
      } catch {
        // view-level handlers show clean messages if restricted
      }
    } else {
      state.contracts = [];
      renderContractsGrid();
    }
    if (state.user && state.user.role === 'admin') {
      loadAdminUsers(false);
    }
    loadNotifications(false);
    loadMessageSummary(true);
    startNotifPolling();
    const rawHash = (window.location.hash || '').replace(/^#/, '');
    const isAuthHash = rawHash === 'login' || rawHash === 'register' || rawHash === 'setup';
    if (forceDashboard || !rawHash || isAuthHash) {
      pushRoute('dashboard', true);
    }
    await applyRouteFromHash();
  }

  async function init() {
    try {
      const health = await fetch('/api/health', { cache: 'no-store' }).then((r) => r.json());
      state.authRequired = true;
      state.setupRequired = Boolean(health.setupRequired);
      updateStoragePill(health.storage);
      updateLandingLiveStats(health.publicStats, health.storage);
    } catch {
      showLanding({ skipHistory: true });
      showToast('Could not connect to portal server.', true);
      return;
    }

    if (!state.token) {
      const rawHash = (window.location.hash || '').replace(/^#/, '');
      const hasPending = Boolean(loadPendingApprovalInfo());
      if (rawHash === 'login' || rawHash === 'register' || rawHash === 'setup') {
        showLogin(rawHash === 'setup' && !state.setupRequired ? 'login' : rawHash, { skipHistory: true });
      } else if (hasPending) {
        showLogin('login', { skipHistory: true });
      } else {
        showLanding({ skipHistory: true });
      }
      return;
    }

    try {
      const me = await api('/api/auth/me');
      state.user = me.user || null;
      await enterAuthenticatedApp();
    } catch (err) {
      if (err.message !== 'Authentication required') {
        showToast(err.message, true);
      }
    }
  }

  // Event Listeners
  let activeSecretModalPayload = { code: '', filename: 'rda-recovery-key.txt', extraText: '' };

  async function copyTextSafe(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        showToast('Copied to clipboard.');
        return;
      }
    } catch {
      // fallback below
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast('Copied to clipboard.');
    } catch {
      showToast('Could not copy automatically — please select and copy the key manually.', true);
    } finally {
      ta.remove();
    }
  }

  function downloadSecretTextFile(filename, title, code, extraText = '') {
    const content = [
      'RDA ICDP L1 Responsiveness Check Portal',
      '========================================',
      title,
      `Generated: ${new Date().toISOString()}`,
      '',
      `KEY / CODE: ${code}`,
      extraText ? `\n${extraText}` : '',
      '\nKeep this confidential and store it in a secure location.'
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'rda-security-key.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function openSecretModal({ eyebrow, title, desc, code, extraText = '', filename = 'rda-recovery-key.txt' }) {
    activeSecretModalPayload = { code: String(code || ''), filename, extraText: extraText || title };
    els.secretModalEyebrow.textContent = eyebrow || 'ONE-TIME SECURITY CODE';
    els.secretModalTitle.textContent = title || 'Security Code';
    els.secretModalDesc.textContent = desc || '';
    els.secretModalCode.textContent = activeSecretModalPayload.code;
    if (extraText) {
      els.secretModalExtra.textContent = extraText;
      els.secretModalExtra.classList.remove('hidden');
    } else {
      els.secretModalExtra.classList.add('hidden');
    }
    els.secretModal.classList.remove('hidden');
  }

  function closeSecretModal() {
    activeSecretModalPayload = { code: '', filename: 'rda-recovery-key.txt', extraText: '' };
    els.secretModalCode.textContent = '';
    els.secretModal.classList.add('hidden');
  }

  els.secretModalCopyBtn.addEventListener('click', () => {
    if (activeSecretModalPayload.code) copyTextSafe(activeSecretModalPayload.code);
  });
  els.secretModalDownloadBtn.addEventListener('click', () => {
    if (activeSecretModalPayload.code) {
      downloadSecretTextFile(
        activeSecretModalPayload.filename,
        els.secretModalTitle.textContent,
        activeSecretModalPayload.code,
        activeSecretModalPayload.extraText
      );
    }
  });
  els.secretModalCloseBtn.addEventListener('click', closeSecretModal);
  els.secretModal.addEventListener('click', (e) => {
    if (e.target === els.secretModal) closeSecretModal();
  });

  els.authTabLogin.addEventListener('click', () => setAuthMode('login'));
  els.authTabRegister.addEventListener('click', () => setAuthMode('register'));
  els.loginForgotBtn.addEventListener('click', () => setAuthMode('forgot'));
  els.forgotBackBtn.addEventListener('click', () => setAuthMode('login'));
  els.forgotGoLoginBtn.addEventListener('click', () => {
    if (els.forgotKeyEmail.value.trim()) {
      els.loginEmail.value = els.forgotKeyEmail.value.trim();
    }
    setAuthMode('login');
  });
  document.querySelectorAll('[data-forgot-mode]').forEach((btn) => {
    btn.addEventListener('click', () => setForgotMode(btn.dataset.forgotMode));
  });
  els.forgotCopyKeyBtn.addEventListener('click', () => {
    const key = els.forgotRotatedKeyValue.textContent.trim();
    if (key) copyTextSafe(key);
  });
  els.forgotDownloadKeyBtn.addEventListener('click', () => {
    const key = els.forgotRotatedKeyValue.textContent.trim();
    if (key) {
      downloadSecretTextFile(
        'rda-rotated-recovery-key.txt',
        'Rotated Personal Recovery Key',
        key,
        `Account: ${els.forgotKeyEmail.value.trim()}`
      );
    }
  });

  els.forgotAskForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.forgotError.classList.add('hidden');
    els.forgotSuccess.classList.add('hidden');
    try {
      const res = await fetch('/api/auth/forgot-password/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: els.forgotAskEmail.value.trim(),
          note: els.forgotAskNote.value.trim()
        })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not send reset request.');
      els.forgotSuccess.textContent = json.message;
      els.forgotSuccess.classList.remove('hidden');
      els.forgotAskNote.value = '';
    } catch (err) {
      els.forgotError.textContent = err.message;
      els.forgotError.classList.remove('hidden');
    }
  });

  els.forgotCodeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.forgotError.classList.add('hidden');
    els.forgotSuccess.classList.add('hidden');
    if (els.forgotCodePassword.value !== els.forgotCodeConfirm.value) {
      els.forgotError.textContent = 'Passwords do not match.';
      els.forgotError.classList.remove('hidden');
      return;
    }
    try {
      const res = await fetch('/api/auth/forgot-password/reset-with-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: els.forgotCodeEmail.value.trim(),
          code: els.forgotCodeInput.value.trim(),
          newPassword: els.forgotCodePassword.value
        })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Password reset failed.');
      const usedEmail = els.forgotCodeEmail.value.trim();
      els.forgotCodeForm.reset();
      setAuthMode('login');
      els.loginEmail.value = usedEmail;
      showToast(json.message || 'Password reset successfully. Please sign in.');
    } catch (err) {
      els.forgotError.textContent = err.message;
      els.forgotError.classList.remove('hidden');
    }
  });

  els.forgotKeyForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.forgotError.classList.add('hidden');
    els.forgotSuccess.classList.add('hidden');
    els.forgotRotatedKeyBox.classList.add('hidden');
    if (els.forgotKeyPassword.value !== els.forgotKeyConfirm.value) {
      els.forgotError.textContent = 'Passwords do not match.';
      els.forgotError.classList.remove('hidden');
      return;
    }
    try {
      const res = await fetch('/api/auth/forgot-password/reset-with-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: els.forgotKeyEmail.value.trim(),
          recoveryKey: els.forgotKeyInput.value.trim(),
          newPassword: els.forgotKeyPassword.value
        })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Recovery failed.');
      els.forgotSuccess.textContent = json.message || 'Password reset successfully.';
      els.forgotSuccess.classList.remove('hidden');
      els.forgotKeyInput.value = '';
      els.forgotKeyPassword.value = '';
      els.forgotKeyConfirm.value = '';
      if (json.newRecoveryKey) {
        els.forgotRotatedKeyValue.textContent = json.newRecoveryKey;
        els.forgotRotatedKeyBox.classList.remove('hidden');
      }
    } catch (err) {
      els.forgotError.textContent = err.message;
      els.forgotError.classList.remove('hidden');
    }
  });

  els.setupAdminForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.setupError.classList.add('hidden');
    if (els.setupPassword.value !== els.setupConfirmPassword.value) {
      els.setupError.textContent = 'Passwords do not match.';
      els.setupError.classList.remove('hidden');
      return;
    }
    try {
      const res = await fetch('/api/auth/setup-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: els.setupName.value.trim(),
          email: els.setupEmail.value.trim(),
          designation: els.setupDesignation.value.trim(),
          password: els.setupPassword.value
        })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Admin setup failed');
      state.token = json.token;
      state.user = json.user;
      state.setupRequired = false;
      localStorage.setItem('l1_portal_token', state.token);
      els.setupAdminForm.reset();
      await enterAuthenticatedApp(true);
      showToast('Admin account created.');
      if (json.recoveryKey) {
        openSecretModal({
          eyebrow: 'ADMIN PERSONAL RECOVERY KEY',
          title: 'Save Your Admin Recovery Key',
          desc: 'If you ever forget your Admin password, you will need this key to recover your account safely. It is shown only once.',
          code: json.recoveryKey,
          extraText: `Account: ${state.user ? state.user.email : ''}`,
          filename: 'rda-admin-recovery-key.txt'
        });
      }
    } catch (err) {
      els.setupError.textContent = err.message;
      els.setupError.classList.remove('hidden');
    }
  });

  els.loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.loginError.classList.add('hidden');
    if (els.loginNotice) els.loginNotice.classList.add('hidden');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: els.loginEmail.value.trim(),
          password: els.loginPassword.value
        })
      });
      const json = await res.json();
      if (!res.ok) {
        if (json && json.code === 'PENDING_APPROVAL' && json.pendingUserId && json.pendingNoticeToken) {
          const pendingInfo = {
            userId: json.pendingUserId,
            email: json.pendingEmail || els.loginEmail.value.trim().toLowerCase(),
            fullName: json.pendingFullName || '',
            token: json.pendingNoticeToken,
            vapidPublicKey: json.vapidPublicKey || ''
          };
          savePendingApprovalInfo(pendingInfo);
          await subscribePendingApprovalPush(pendingInfo, true);
          startPendingApprovalPolling();
        }
        throw new Error((json && json.error) || 'Login failed');
      }
      savePendingApprovalInfo(null);
      pendingPushBoundUserId = '';
      state.token = json.token;
      state.user = json.user;
      localStorage.setItem('l1_portal_token', state.token);
      els.loginPassword.value = '';
      await enterAuthenticatedApp(true);
    } catch (err) {
      els.loginError.textContent = err.message;
      els.loginError.classList.remove('hidden');
    }
  });

  els.registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.registerError.classList.add('hidden');
    els.registerSuccess.classList.add('hidden');
    if (els.registerPassword.value !== els.registerConfirmPassword.value) {
      els.registerError.textContent = 'Passwords do not match.';
      els.registerError.classList.remove('hidden');
      return;
    }
    try {
      const regEmailVal = els.registerEmail.value.trim().toLowerCase();
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: els.registerName.value.trim(),
          email: regEmailVal,
          designation: els.registerDesignation.value.trim(),
          password: els.registerPassword.value
        })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Registration failed');
      els.registerForm.reset();
      els.registerSuccess.textContent =
        json.message || 'Account created. Please wait for Admin approval before signing in.';
      els.registerSuccess.classList.remove('hidden');
      if (json.user && json.user.id && json.pendingNoticeToken) {
        const pendingInfo = {
          userId: json.user.id,
          email: json.user.email || regEmailVal,
          fullName: json.user.fullName || '',
          token: json.pendingNoticeToken,
          vapidPublicKey: json.vapidPublicKey || ''
        };
        savePendingApprovalInfo(pendingInfo);
        await subscribePendingApprovalPush(pendingInfo, true);
        startPendingApprovalPolling();
      }
    } catch (err) {
      els.registerError.textContent = err.message;
      els.registerError.classList.remove('hidden');
    }
  });

  if (els.authEnableApprovalPushBtn) {
    els.authEnableApprovalPushBtn.addEventListener('click', async () => {
      const pending = loadPendingApprovalInfo();
      if (!pending) return;
      const ok = await subscribePendingApprovalPush(pending, true);
      if (ok) {
        showToast('Device notification enabled! You will be alerted as soon as Admin approves.');
      } else if (getDeviceNotifPermission() === 'denied') {
        showToast('Notifications are blocked. Allow Notifications in browser settings.', true);
      }
    });
  }
  if (els.authDismissApprovalWatchBtn) {
    els.authDismissApprovalWatchBtn.addEventListener('click', () => {
      stopPendingApprovalPolling();
      savePendingApprovalInfo(null);
      pendingPushBoundUserId = '';
      renderPendingApprovalWatch();
    });
  }

  els.sidebarOpenBtn.addEventListener('click', openSidebar);
  els.sidebarCloseBtn.addEventListener('click', closeSidebar);
  els.sidebarBackdrop.addEventListener('click', closeSidebar);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (els.secretModal && !els.secretModal.classList.contains('hidden')) {
        closeSecretModal();
        return;
      }
      if (els.permModal && !els.permModal.classList.contains('hidden')) {
        closePermissionsModal();
        return;
      }
      if (els.signoutModal && !els.signoutModal.classList.contains('hidden')) {
        els.signoutModal.classList.add('hidden');
        return;
      }
      if (els.leftSidebar.classList.contains('open')) closeSidebar();
      if (!els.notifDrawer.classList.contains('hidden')) closeNotifDrawer();
    }
  });

  document.addEventListener(
    'wheel',
    (e) => {
      if (document.activeElement && document.activeElement.type === 'number') {
        document.activeElement.blur();
      }
    },
    { passive: true }
  );

  window.addEventListener('beforeunload', (e) => {
    if (state.isDirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  async function performSignOut() {
    if (typeof cancelVoiceRecording === 'function') cancelVoiceRecording();
    if (typeof cleanupActiveCall === 'function') cleanupActiveCall(true);
    if (state.token) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${state.token}`
        },
        body: JSON.stringify({ endpoint: currentPushEndpoint || '' })
      }).catch(() => {});
    }
    pushSubscribed = false;
    currentPushEndpoint = '';
    stopNotifPolling();
    seenMsgThreadStamp = new Map();
    msgSummaryInitialized = false;
    notifiedIncomingCallIds.clear();
    state.token = '';
    state.user = null;
    state.notifications = [];
    state.knownNotifIds = new Set();
    state.messageThreads = [];
    state.activeMessageStaffId = null;
    state.activeMessages = [];
    state.activeThreadCalls = [];
    state.callHistory = [];
    state.callHistoryFilter = 'all';
    state.messagesSubView = 'chats';
    state.unreadMessages = 0;
    updateMessageBadges();
    state.adminUsers = [];
    state.contracts = [];
    state.activeContractId = null;
    state.activeContract = null;
    localStorage.removeItem('l1_portal_token');
    window.history.replaceState(null, '', window.location.pathname || '/');
    els.signoutModal.classList.add('hidden');
    closeNotifDrawer();
    closeSidebar();
    resetWorkspaceDom();
    await refreshAuthStatusAndShowLanding();
  }

  els.navLogoutBtn.addEventListener('click', () => {
    if (!confirmDiscardIfDirty()) return;
    closeSidebar();
    if (state.user && state.user.fullName) {
      els.signoutModalDesc.textContent = `You are signed in as ${state.user.fullName}. Do you want to sign out now?`;
    } else {
      els.signoutModalDesc.textContent = 'Are you sure you want to sign out of your current session?';
    }
    els.signoutModal.classList.remove('hidden');
    els.signoutCancelBtn.focus();
  });

  els.signoutCancelBtn.addEventListener('click', () => {
    els.signoutModal.classList.add('hidden');
  });

  els.signoutModal.addEventListener('click', (e) => {
    if (e.target === els.signoutModal) {
      els.signoutModal.classList.add('hidden');
    }
  });

  els.signoutConfirmBtn.addEventListener('click', performSignOut);

  els.sideUserInfo.addEventListener('click', () => {
    if (!confirmDiscardIfDirty()) return;
    openProfileView();
  });

  els.profileBackBtn.addEventListener('click', async () => {
    await openDashboard();
  });

  els.profileUploadBtn.addEventListener('click', () => {
    els.profilePhotoInput.click();
  });

  async function persistProfilePhotoNow(newAvatarUrl) {
    const user = state.user;
    if (!user || user.source !== 'db') return;
    const fullName = (els.profileName && els.profileName.value.trim()) || user.fullName || '';
    const designation = (els.profileDesignation && els.profileDesignation.value.trim()) || user.designation || '';
    const email = (els.profileEmail && els.profileEmail.value.trim()) || user.email || '';
    const res = await api('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify({
        fullName,
        designation,
        email,
        avatarUrl: newAvatarUrl || ''
      })
    });
    state.user = res.user;
    state.profileDraftAvatar = res.user.avatarUrl || '';
    updateUserUI();
    renderProfileView();
    loadMessageSummary(true);
    loadNotifications(true);
    if (state.user && state.user.role === 'admin') {
      loadAdminUsers(false);
    }
  }

  els.profilePhotoInput.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    els.profilePhotoInput.value = '';
    if (!file) return;
    els.profileError.classList.add('hidden');
    try {
      const dataUrl = await resizeImageToDataUrl(file, 256);
      state.profileDraftAvatar = dataUrl;
      renderProfileView();
      if (state.user && state.user.source === 'db') {
        await persistProfilePhotoNow(dataUrl);
        showToast('Profile photo saved! Other team members can see it now.');
      } else {
        showToast('Photo selected.');
      }
    } catch (err) {
      els.profileError.textContent = err.message;
      els.profileError.classList.remove('hidden');
    }
  });

  els.profileRemovePhotoBtn.addEventListener('click', async () => {
    state.profileDraftAvatar = '';
    renderProfileView();
    if (state.user && state.user.source === 'db') {
      try {
        await persistProfilePhotoNow('');
        showToast('Profile photo removed.');
      } catch (err) {
        els.profileError.textContent = err.message;
        els.profileError.classList.remove('hidden');
      }
    }
  });

  els.profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.profileError.classList.add('hidden');
    try {
      const res = await api('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: els.profileName.value.trim(),
          designation: els.profileDesignation.value.trim(),
          email: els.profileEmail.value.trim(),
          avatarUrl: state.profileDraftAvatar || ''
        })
      });
      state.user = res.user;
      state.profileDraftAvatar = res.user.avatarUrl || '';
      updateUserUI();
      renderProfileView();
      renderDashboard();
      loadMessageSummary(true);
      loadNotifications(true);
      if (state.user && state.user.role === 'admin') {
        loadAdminUsers(false);
      }
      showToast('Profile updated successfully.');
    } catch (err) {
      els.profileError.textContent = err.message;
      els.profileError.classList.remove('hidden');
    }
  });

  els.passwordChangeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.pwChangeError.classList.add('hidden');
    els.pwChangeSuccess.classList.add('hidden');
    if (els.pwNew.value !== els.pwConfirm.value) {
      els.pwChangeError.textContent = 'New passwords do not match.';
      els.pwChangeError.classList.remove('hidden');
      return;
    }
    try {
      els.pwChangeBtn.disabled = true;
      const res = await api('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({
          currentPassword: els.pwCurrent.value,
          newPassword: els.pwNew.value
        })
      });
      state.user = res.user;
      els.passwordChangeForm.reset();
      els.pwChangeSuccess.textContent = res.message || 'Password updated successfully.';
      els.pwChangeSuccess.classList.remove('hidden');
      showToast('Password updated.');
    } catch (err) {
      els.pwChangeError.textContent = err.message;
      els.pwChangeError.classList.remove('hidden');
    } finally {
      els.pwChangeBtn.disabled = false;
    }
  });

  els.recoveryGenerateForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.recoveryGenerateError.classList.add('hidden');
    try {
      els.recoveryGenerateBtn.disabled = true;
      const res = await api('/api/auth/recovery-key', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: els.recoveryCurrentPw.value
        })
      });
      state.user = res.user;
      els.recoveryGenerateForm.reset();
      renderProfileView();
      if (res.recoveryKey) {
        openSecretModal({
          eyebrow: 'PERSONAL RECOVERY KEY',
          title: 'Save Your Personal Recovery Key',
          desc: 'Keep this key offline in a safe place. Anyone with this key can reset your password — previous keys are now invalid.',
          code: res.recoveryKey,
          extraText: `Account: ${state.user ? state.user.email : ''}`,
          filename: 'rda-personal-recovery-key.txt'
        });
      }
    } catch (err) {
      els.recoveryGenerateError.textContent = err.message;
      els.recoveryGenerateError.classList.remove('hidden');
    } finally {
      els.recoveryGenerateBtn.disabled = false;
    }
  });

  els.navNotifBtn.addEventListener('click', openNotifDrawer);
  els.headerNotifBtn.addEventListener('click', openNotifDrawer);
  els.dashNotifBtn.addEventListener('click', openNotifDrawer);
  els.navMessagesBtn.addEventListener('click', async () => {
    if (!confirmDiscardIfDirty()) return;
    await openMessagesView();
  });
  els.dashMsgBtn.addEventListener('click', async () => {
    if (!confirmDiscardIfDirty()) return;
    await openMessagesView();
  });
  els.messagesBackBtn.addEventListener('click', async () => {
    cancelVoiceRecording();
    await openDashboard();
  });
  els.messagesRefreshBtn.addEventListener('click', async () => {
    const prevText = els.messagesRefreshBtn.textContent;
    els.messagesRefreshBtn.disabled = true;
    els.messagesRefreshBtn.textContent = '↻ Refreshing...';
    try {
      const me = await api('/api/auth/me');
      if (me && me.user) {
        state.user = me.user;
        updateUserUI();
      }
      await loadMessageSummary(true, true);
      if (
        !state.activeMessageStaffId ||
        !state.messageThreads.some((t) => (t.partnerId || t.staffId) === state.activeMessageStaffId)
      ) {
        const first = state.messageThreads[0];
        state.activeMessageStaffId = first ? first.partnerId || first.staffId : null;
      }
      renderMessageThreads();
      await Promise.all([loadActiveThreadMessages(false), loadCallHistory(true)]);
      showToast('Messages refreshed.');
    } catch (err) {
      if (err.message !== 'Authentication required') {
        showToast(err.message || 'Could not refresh messages.', true);
      }
    } finally {
      els.messagesRefreshBtn.disabled = false;
      els.messagesRefreshBtn.textContent = prevText || '↻ Refresh';
    }
  });
  if (els.messagesTabChats) {
    els.messagesTabChats.addEventListener('click', () => switchMessagesSubView('chats'));
  }
  if (els.messagesTabCalls) {
    els.messagesTabCalls.addEventListener('click', () => switchMessagesSubView('calls'));
  }
  if (els.callHistoryFilters) {
    els.callHistoryFilters.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-call-filter]');
      if (!btn) return;
      state.callHistoryFilter = btn.dataset.callFilter || 'all';
      els.callHistoryFilters.querySelectorAll('.filter-chip').forEach((chip) => {
        chip.classList.toggle('active', chip === btn);
      });
      renderCallHistory();
    });
  }
  if (els.callHistorySearch) {
    els.callHistorySearch.addEventListener('input', renderCallHistory);
  }
  if (els.callHistoryClearBtn) {
    els.callHistoryClearBtn.addEventListener('click', async () => {
      if (!(state.callHistory || []).length) return;
      if (!window.confirm('Clear all your call history?')) return;
      try {
        els.callHistoryClearBtn.disabled = true;
        await api('/api/calls/history', { method: 'DELETE' });
        state.callHistory = [];
        state.activeThreadCalls = [];
        renderCallHistory();
        if (state.activeMessageStaffId) {
          renderChatMessages();
        }
        showToast('Call history cleared.');
      } catch (err) {
        showToast(err.message || 'Could not clear call history.', true);
      } finally {
        els.callHistoryClearBtn.disabled = false;
      }
    });
  }
  if (els.callHistoryList) {
    els.callHistoryList.addEventListener('click', async (e) => {
      const delCallBtn = e.target.closest('button[data-delete-call-id]');
      if (delCallBtn) {
        const callId = delCallBtn.dataset.deleteCallId;
        if (!callId) return;
        if (!window.confirm('Delete this call record?')) return;
        try {
          delCallBtn.disabled = true;
          await api(`/api/calls/history/${encodeURIComponent(callId)}`, { method: 'DELETE' });
          state.callHistory = (state.callHistory || []).filter((c) => String(c.callId || c.id) !== callId);
          state.activeThreadCalls = (state.activeThreadCalls || []).filter((c) => String(c.callId || c.id) !== callId);
          renderCallHistory();
          if (state.activeMessageStaffId) renderChatMessages();
          showToast('Call record deleted.');
        } catch (err) {
          delCallBtn.disabled = false;
          showToast(err.message || 'Could not delete call record.', true);
        }
        return;
      }
      const chatBtn = e.target.closest('button[data-call-open-chat]');
      if (chatBtn) {
        const pid = chatBtn.dataset.callOpenChat;
        if (pid) {
          switchMessagesSubView('chats');
          state.activeMessageStaffId = pid;
          setMobileChatOpen(true);
          renderMessageThreads();
          await loadActiveThreadMessages();
        }
        return;
      }
      const callBtn = e.target.closest('button[data-call-back-id]');
      if (callBtn) {
        const pid = callBtn.dataset.callBackId;
        if (pid) {
          state.activeMessageStaffId = pid;
          renderMessageThreads();
          await startVoiceCall();
        }
      }
    });
  }
  if (els.chatMobileBackBtn) {
    els.chatMobileBackBtn.addEventListener('click', () => {
      cancelVoiceRecording();
      setMobileChatOpen(false);
    });
  }
  if (els.mobNavDashboard) {
    els.mobNavDashboard.addEventListener('click', async () => {
      if (!confirmDiscardIfDirty()) return;
      await openDashboard();
    });
  }
  if (els.mobNavContracts) {
    els.mobNavContracts.addEventListener('click', async () => {
      if (!confirmDiscardIfDirty()) return;
      await loadContracts();
      switchView('contracts');
    });
  }
  if (els.mobNavMessages) {
    els.mobNavMessages.addEventListener('click', async () => {
      if (!confirmDiscardIfDirty()) return;
      await openMessagesView();
    });
  }
  if (els.mobNavProfile) {
    els.mobNavProfile.addEventListener('click', () => {
      if (!confirmDiscardIfDirty()) return;
      openProfileView();
    });
  }
  els.messagesSearch.addEventListener('input', renderMessageThreads);
  els.messagesThreadsList.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-thread-staff-id]');
    if (!btn) return;
    cancelVoiceRecording();
    clearPendingAttachment();
    stopTypingBroadcast();
    state.activeMessageStaffId = btn.dataset.threadStaffId;
    state.activePartnerTyping = false;
    setMobileChatOpen(true);
    renderMessageThreads();
    await loadActiveThreadMessages();
  });
  async function saveInlineChatPermissions() {
    const thread = (state.messageThreads || []).find((t) => (t.partnerId || t.staffId) === state.activeMessageStaffId);
    if (!thread || thread.role === 'admin') return;
    const id = thread.partnerId || thread.staffId;
    const existingUser = (state.adminUsers || []).find((u) => u.id === id);
    const basePerms = (existingUser && existingUser.permissions) || thread.permissions || {};
    const permissions = {
      canRead: basePerms.canRead !== undefined ? Boolean(basePerms.canRead) : true,
      canCreate: basePerms.canCreate !== undefined ? Boolean(basePerms.canCreate) : true,
      canEdit: basePerms.canEdit !== undefined ? Boolean(basePerms.canEdit) : true,
      canDelete: Boolean(basePerms.canDelete),
      canMessageAdmin: els.chatToggleMsgAdmin.checked,
      canMessageStaff: els.chatToggleMsgStaff.checked
    };
    try {
      const res = await api(`/api/admin/users/${encodeURIComponent(id)}/permissions`, {
        method: 'PUT',
        body: JSON.stringify({ permissions })
      });
      thread.permissions = res.user.permissions;
      renderMessageThreads();
      renderChatThreadHeader();
      loadAdminUsers(false);
      showToast(`Chat permissions updated for ${thread.title}.`);
    } catch (err) {
      renderChatThreadHeader();
      showToast(err.message, true);
    }
  }

  els.chatToggleMsgAdmin.addEventListener('change', saveInlineChatPermissions);
  els.chatToggleMsgStaff.addEventListener('change', saveInlineChatPermissions);
  els.chatOpenAllPermsBtn.addEventListener('click', async () => {
    if (!state.activeMessageStaffId) return;
    if (!state.adminUsers || state.adminUsers.length === 0) {
      await loadAdminUsers(false);
    }
    openPermissionsModal(state.activeMessageStaffId);
  });

  els.chatQuickChips.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-quick-msg]');
    if (!btn) return;
    els.chatInput.value = btn.dataset.quickMsg || '';
    els.chatInput.focus();
  });

  if (els.chatClearBtn) {
    els.chatClearBtn.addEventListener('click', async () => {
      const pid = state.activeMessageStaffId;
      if (!pid) return;
      const thread = (state.messageThreads || []).find((t) => (t.partnerId || t.staffId) === pid);
      const who = thread ? thread.title : 'this user';
      if (!window.confirm(`Clear all chat messages with ${who}?`)) return;
      try {
        els.chatClearBtn.disabled = true;
        await api(`/api/messages/thread/${encodeURIComponent(pid)}`, { method: 'DELETE' });
        state.activeMessages = [];
        renderChatThreadHeader();
        renderChatMessages();
        await loadMessageSummary(true);
        showToast('Chat cleared.');
      } catch (err) {
        showToast(err.message || 'Could not clear chat.', true);
      } finally {
        els.chatClearBtn.disabled = false;
      }
    });
  }

  els.chatThreadBody.addEventListener('click', async (e) => {
    const imgThumb = e.target.closest('img[data-lightbox-msg-id]');
    if (imgThumb) {
      const msg = (state.activeMessages || []).find((m) => m.id === imgThumb.dataset.lightboxMsgId);
      if (msg && msg.attachmentData && els.chatImageModal && els.chatImageModalImg) {
        els.chatImageModalImg.src = msg.attachmentData;
        if (els.chatImageModalTitle) els.chatImageModalTitle.textContent = msg.attachmentName || 'Photo Preview';
        if (els.chatImageModalDownload) {
          els.chatImageModalDownload.href = msg.attachmentData;
          els.chatImageModalDownload.download = msg.attachmentName || 'photo.jpg';
        }
        els.chatImageModal.classList.remove('hidden');
      }
      return;
    }
    const openPdfBtn = e.target.closest('button[data-open-pdf-msg-id]');
    if (openPdfBtn) {
      const msg = (state.activeMessages || []).find((m) => m.id === openPdfBtn.dataset.openPdfMsgId);
      if (msg && msg.attachmentData) {
        const blob = dataUrlToBlob(msg.attachmentData);
        if (blob) {
          const blobUrl = URL.createObjectURL(blob);
          window.open(blobUrl, '_blank', 'noopener');
          setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
        }
      }
      return;
    }
    const delCallBtn = e.target.closest('button[data-delete-call-id]');
    if (delCallBtn) {
      const callId = delCallBtn.dataset.deleteCallId;
      if (!callId) return;
      if (!window.confirm('Delete this call record?')) return;
      try {
        delCallBtn.disabled = true;
        await api(`/api/calls/history/${encodeURIComponent(callId)}`, { method: 'DELETE' });
        state.activeThreadCalls = (state.activeThreadCalls || []).filter((c) => String(c.callId || c.id) !== callId);
        state.callHistory = (state.callHistory || []).filter((c) => String(c.callId || c.id) !== callId);
        renderChatMessages();
        renderCallHistory();
        showToast('Call record deleted.');
      } catch (err) {
        delCallBtn.disabled = false;
        showToast(err.message || 'Could not delete call record.', true);
      }
      return;
    }
    const btn = e.target.closest('button[data-delete-msg-id]');
    if (!btn) return;
    const msgId = btn.dataset.deleteMsgId;
    if (!msgId) return;
    if (!window.confirm('Delete this message?')) return;
    try {
      btn.disabled = true;
      await api(`/api/messages/${encodeURIComponent(msgId)}`, { method: 'DELETE' });
      state.activeMessages = (state.activeMessages || []).filter((m) => m.id !== msgId);
      renderChatThreadHeader();
      renderChatMessages();
      await loadMessageSummary(true);
      loadNotifications(true);
      showToast('Message deleted.');
    } catch (err) {
      btn.disabled = false;
      showToast(err.message, true);
    }
  });

  let voiceRec = {
    recorder: null,
    stream: null,
    chunks: [],
    timer: null,
    startedAt: 0,
    action: 'cancel',
    targetStaffId: null
  };

  function formatRecTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  function stopVoiceStream() {
    if (voiceRec.timer) {
      clearInterval(voiceRec.timer);
      voiceRec.timer = null;
    }
    if (voiceRec.stream) {
      voiceRec.stream.getTracks().forEach((t) => t.stop());
      voiceRec.stream = null;
    }
    voiceRec.recorder = null;
    voiceRec.chunks = [];
    if (els.chatRecBar) els.chatRecBar.classList.add('hidden');
    const thread = (state.messageThreads || []).find((t) => (t.partnerId || t.staffId) === state.activeMessageStaffId);
    if (els.chatForm && thread && thread.canSend !== false) {
      els.chatForm.classList.remove('hidden');
    }
  }

  function cancelVoiceRecording() {
    voiceRec.action = 'cancel';
    if (voiceRec.recorder && voiceRec.recorder.state !== 'inactive') {
      try {
        voiceRec.recorder.stop();
      } catch {
        stopVoiceStream();
      }
    } else {
      stopVoiceStream();
    }
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Could not read recorded audio.'));
      reader.readAsDataURL(blob);
    });
  }

  async function startVoiceRecording() {
    const staffId = state.activeMessageStaffId || (state.user && state.user.role !== 'admin' ? state.user.id : null);
    if (!staffId) {
      showToast('Select a conversation first.', true);
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      showToast('Voice recording is not supported in this browser or connection.', true);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
      const mimeType = candidates.find((m) => typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(m)) || '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 })
        : new MediaRecorder(stream);

      voiceRec.stream = stream;
      voiceRec.recorder = recorder;
      voiceRec.chunks = [];
      voiceRec.startedAt = Date.now();
      voiceRec.action = 'cancel';
      voiceRec.targetStaffId = staffId;

      recorder.addEventListener('dataavailable', (e) => {
        if (e.data && e.data.size > 0) {
          voiceRec.chunks.push(e.data);
        }
      });

      recorder.addEventListener('stop', async () => {
        const shouldSend = voiceRec.action === 'send';
        const targetId = voiceRec.targetStaffId;
        const durationSec = Math.max(1, Math.round((Date.now() - voiceRec.startedAt) / 1000));
        const blobType = (recorder.mimeType || 'audio/webm').split(';')[0];
        const blob = new Blob(voiceRec.chunks, { type: blobType });
        stopVoiceStream();

        if (!shouldSend || !targetId || blob.size === 0) return;
        try {
          els.chatSendBtn.disabled = true;
          const audioData = await blobToDataUrl(blob);
          const optionalText = els.chatInput.value.trim();
          await api(`/api/messages/thread/${encodeURIComponent(targetId)}`, {
            method: 'POST',
            body: JSON.stringify({
              text: optionalText,
              audioData,
              audioDuration: durationSec
            })
          });
          els.chatInput.value = '';
          await loadActiveThreadMessages();
        } catch (err) {
          showToast(err.message || 'Could not send voice message.', true);
        } finally {
          els.chatSendBtn.disabled = false;
        }
      });

      recorder.start();
      if (els.chatForm) els.chatForm.classList.add('hidden');
      if (els.chatRecBar) els.chatRecBar.classList.remove('hidden');
      if (els.chatRecTimer) els.chatRecTimer.textContent = '0:00';

      voiceRec.timer = setInterval(() => {
        const elapsed = Math.floor((Date.now() - voiceRec.startedAt) / 1000);
        if (els.chatRecTimer) els.chatRecTimer.textContent = formatRecTime(elapsed);
        if (elapsed >= 60) {
          voiceRec.action = 'send';
          if (voiceRec.recorder && voiceRec.recorder.state !== 'inactive') {
            voiceRec.recorder.stop();
          }
          showToast('Maximum 1-minute voice note reached — sending.');
        }
      }, 400);
    } catch (err) {
      stopVoiceStream();
      showToast('Microphone access was denied or unavailable.', true);
    }
  }

  if (els.chatMicBtn) {
    els.chatMicBtn.addEventListener('click', startVoiceRecording);
  }
  if (els.chatRecCancelBtn) {
    els.chatRecCancelBtn.addEventListener('click', cancelVoiceRecording);
  }
  if (els.chatRecSendBtn) {
    els.chatRecSendBtn.addEventListener('click', () => {
      voiceRec.action = 'send';
      if (voiceRec.recorder && voiceRec.recorder.state !== 'inactive') {
        voiceRec.recorder.stop();
      }
    });
  }

  if (els.chatImageModalClose && els.chatImageModal) {
    els.chatImageModalClose.addEventListener('click', () => els.chatImageModal.classList.add('hidden'));
    els.chatImageModal.addEventListener('click', (e) => {
      if (e.target === els.chatImageModal) els.chatImageModal.classList.add('hidden');
    });
  }

  let pendingChatAttachment = null;
  let typingBroadcastState = {
    sentTrueAt: 0,
    partnerId: null,
    idleTimer: null
  };

  function sendTypingSignal(partnerId, isTyping) {
    if (!state.token || !partnerId) return;
    api(`/api/messages/typing/${encodeURIComponent(partnerId)}`, {
      method: 'POST',
      body: JSON.stringify({ isTyping: Boolean(isTyping) })
    }).catch(() => {});
  }

  function stopTypingBroadcast() {
    if (typingBroadcastState.idleTimer) {
      clearTimeout(typingBroadcastState.idleTimer);
      typingBroadcastState.idleTimer = null;
    }
    if (typingBroadcastState.partnerId) {
      sendTypingSignal(typingBroadcastState.partnerId, false);
    }
    typingBroadcastState.partnerId = null;
    typingBroadcastState.sentTrueAt = 0;
  }

  function renderPendingAttachmentPreview() {
    if (!els.chatAttachPreview) return;
    if (!pendingChatAttachment) {
      els.chatAttachPreview.classList.add('hidden');
      els.chatAttachPreview.innerHTML = '';
      return;
    }
    els.chatAttachPreview.classList.remove('hidden');
    const isImg = String(pendingChatAttachment.type || '').startsWith('image/');
    const thumbHtml = isImg
      ? `<img class="chat-attach-thumb" src="${escapeHtml(pendingChatAttachment.dataUrl)}" alt="" />`
      : `<span class="chat-pdf-icon" aria-hidden="true">📄</span>`;
    els.chatAttachPreview.innerHTML = `
      <div class="chat-attach-preview-left">
        ${thumbHtml}
        <div class="chat-attach-info">
          <div class="chat-attach-name">${escapeHtml(pendingChatAttachment.name)}</div>
          <div class="chat-attach-size">${escapeHtml(formatBytesHuman(pendingChatAttachment.size))} · Ready to send</div>
        </div>
      </div>
      <button type="button" class="btn btn-sm btn-secondary" id="chat-attach-remove-btn">✕ Remove</button>
    `;
  }

  function clearPendingAttachment() {
    pendingChatAttachment = null;
    if (els.chatFileInput) els.chatFileInput.value = '';
    renderPendingAttachmentPreview();
  }

  function compressImageToDataUrl(file, maxSide = 1600, quality = 0.84) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxSide || h > maxSide) {
            if (w >= h) {
              h = Math.round((h * maxSide) / w);
              w = maxSide;
            } else {
              w = Math.round((w * maxSide) / h);
              h = maxSide;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const outUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(outUrl);
        };
        img.onerror = () => reject(new Error('Could not process selected photo.'));
        img.src = reader.result;
      };
      reader.onerror = () => reject(new Error('Could not read selected photo.'));
      reader.readAsDataURL(file);
    });
  }

  async function handleChatFileSelected(file) {
    if (!file) return;
    const type = String(file.type || '').toLowerCase();
    const isPdf = type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
    const isAllowedImg = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'].includes(type);
    if (!isPdf && !isAllowedImg) {
      showToast('Only PNG/JPG/WEBP/GIF photos or PDF files are supported.', true);
      return;
    }
    try {
      let dataUrl = '';
      let finalType = isPdf ? 'application/pdf' : type === 'image/jpg' ? 'image/jpeg' : type;
      let finalSize = file.size;
      if (isPdf) {
        if (file.size > 2.5 * 1024 * 1024) {
          showToast('PDF file is too large (maximum 2.5 MB).', true);
          return;
        }
        dataUrl = await blobToDataUrl(file);
      } else if (type !== 'image/gif' && file.size > 1.2 * 1024 * 1024) {
        dataUrl = await compressImageToDataUrl(file, 1600, 0.84);
        finalType = 'image/jpeg';
        finalSize = Math.round((dataUrl.length * 3) / 4);
      } else {
        if (file.size > 2.5 * 1024 * 1024) {
          showToast('Photo is too large (maximum 2.5 MB).', true);
          return;
        }
        dataUrl = await blobToDataUrl(file);
      }
      if (dataUrl.length > 3600000) {
        showToast('Selected file is too large after encoding (max 2.5 MB).', true);
        return;
      }
      pendingChatAttachment = {
        name: file.name || (isPdf ? 'document.pdf' : 'photo.jpg'),
        type: finalType,
        size: finalSize,
        dataUrl
      };
      renderPendingAttachmentPreview();
      els.chatInput.focus();
    } catch (err) {
      showToast(err.message || 'Could not attach selected file.', true);
    }
  }

  if (els.chatAttachBtn && els.chatFileInput) {
    els.chatAttachBtn.addEventListener('click', () => {
      const staffId = state.activeMessageStaffId || (state.user && state.user.role !== 'admin' ? state.user.id : null);
      if (!staffId) {
        showToast('Select a conversation first.', true);
        return;
      }
      els.chatFileInput.click();
    });
    els.chatFileInput.addEventListener('change', async () => {
      const file = els.chatFileInput.files && els.chatFileInput.files[0];
      if (file) await handleChatFileSelected(file);
    });
  }

  if (els.chatAttachPreview) {
    els.chatAttachPreview.addEventListener('click', (e) => {
      if (e.target.closest('#chat-attach-remove-btn')) {
        clearPendingAttachment();
      }
    });
  }

  if (els.chatInput) {
    els.chatInput.addEventListener('input', () => {
      const pid = state.activeMessageStaffId || (state.user && state.user.role !== 'admin' ? state.user.id : null);
      if (!pid) return;
      const hasVal = els.chatInput.value.trim().length > 0;
      if (!hasVal) {
        stopTypingBroadcast();
        return;
      }
      const now = Date.now();
      if (typingBroadcastState.partnerId !== pid || now - typingBroadcastState.sentTrueAt > 2000) {
        typingBroadcastState.partnerId = pid;
        typingBroadcastState.sentTrueAt = now;
        sendTypingSignal(pid, true);
      }
      if (typingBroadcastState.idleTimer) clearTimeout(typingBroadcastState.idleTimer);
      typingBroadcastState.idleTimer = setTimeout(() => {
        stopTypingBroadcast();
      }, 3000);
    });
    els.chatInput.addEventListener('blur', () => {
      stopTypingBroadcast();
    });
  }

  els.chatForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = els.chatInput.value.trim();
    const staffId = state.activeMessageStaffId || (state.user && state.user.role !== 'admin' ? state.user.id : null);
    if ((!text && !pendingChatAttachment) || !staffId) return;
    stopTypingBroadcast();
    try {
      els.chatSendBtn.disabled = true;
      const bodyPayload = { text };
      if (pendingChatAttachment) {
        bodyPayload.attachmentName = pendingChatAttachment.name;
        bodyPayload.attachmentType = pendingChatAttachment.type;
        bodyPayload.attachmentSize = pendingChatAttachment.size;
        bodyPayload.attachmentData = pendingChatAttachment.dataUrl;
      }
      await api(`/api/messages/thread/${encodeURIComponent(staffId)}`, {
        method: 'POST',
        body: JSON.stringify(bodyPayload)
      });
      els.chatInput.value = '';
      clearPendingAttachment();
      await loadActiveThreadMessages();
    } catch (err) {
      showToast(err.message, true);
    } finally {
      els.chatSendBtn.disabled = false;
      els.chatInput.focus();
    }
  });

  // WebRTC Voice Calls from Chat
  const CALL_ICE_CONFIG = {
    iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }]
  };
  const callSession = {
    callId: null,
    status: 'idle',
    isCaller: false,
    partner: null,
    offer: null,
    pc: null,
    localStream: null,
    muted: false,
    pendingOutgoingCandidates: [],
    appliedRemoteCandidates: new Set(),
    remoteDescriptionSet: false,
    pollTimer: null,
    pollIntervalMs: 2200,
    durationTimer: null,
    connectedAt: 0,
    ringTimer: null,
    audioCtx: null,
    handledEndedIds: new Set()
  };

  function stopRingTone() {
    if (callSession.ringTimer) {
      clearInterval(callSession.ringTimer);
      callSession.ringTimer = null;
    }
  }

  function playSingleBeep() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!callSession.audioCtx) callSession.audioCtx = new Ctx();
      if (callSession.audioCtx.state === 'suspended') {
        callSession.audioCtx.resume().catch(() => { });
      }
      const now = callSession.audioCtx.currentTime;
      const osc = callSession.audioCtx.createOscillator();
      const gain = callSession.audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(880, now + 0.16);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
      osc.connect(gain);
      gain.connect(callSession.audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.4);
    } catch {
      // ignore Web Audio autoplay restrictions
    }
  }

  function startRingTone() {
    stopRingTone();
    playSingleBeep();
    callSession.ringTimer = setInterval(playSingleBeep, 2000);
  }

  function renderCallOverlay() {
    if (!els.callOverlay) return;
    if (callSession.status === 'idle') {
      els.callOverlay.classList.add('hidden');
      return;
    }
    els.callOverlay.classList.remove('hidden');
    const p = callSession.partner || {};
    renderAvatarInto(els.callPartnerAvatar, p, p.fullName, p.email);
    els.callPartnerName.textContent = p.fullName || 'Team Member';

    const isIncoming = callSession.status === 'incoming';
    const isCalling = callSession.status === 'calling';
    const isActive = callSession.status === 'active' || callSession.status === 'connecting';

    els.callAcceptBtn.classList.toggle('hidden', !isIncoming);
    els.callDeclineBtn.classList.toggle('hidden', !isIncoming);
    els.callMuteBtn.classList.toggle('hidden', !isActive);
    els.callHangupBtn.classList.toggle('hidden', isIncoming);
    els.callMuteBtn.textContent = callSession.muted ? '🔇 Unmute' : '🎙️ Mute';

    if (isIncoming) {
      els.callStatusText.textContent = 'Incoming voice call…';
    } else if (isCalling) {
      els.callStatusText.textContent = 'Calling… (waiting for answer)';
    } else if (callSession.status === 'connecting') {
      els.callStatusText.textContent = 'Connecting audio…';
    } else if (callSession.status === 'active') {
      const elapsed = callSession.connectedAt ? Math.floor((Date.now() - callSession.connectedAt) / 1000) : 0;
      els.callStatusText.textContent = `In Call · ${formatRecTime(elapsed)}`;
    }
  }

  function setCallPollCadence(ms) {
    if (!state.token) return;
    if (callSession.pollIntervalMs === ms && callSession.pollTimer) return;
    if (callSession.pollTimer) clearInterval(callSession.pollTimer);
    callSession.pollIntervalMs = ms;
    callSession.pollTimer = setInterval(pollCallState, ms);
  }

  function stopCallPolling() {
    if (callSession.pollTimer) {
      clearInterval(callSession.pollTimer);
      callSession.pollTimer = null;
    }
  }

  function startCallPolling() {
    stopCallPolling();
    setCallPollCadence(2200);
    pollCallState();
  }

  function cleanupActiveCall(silent = false) {
    stopRingTone();
    if (callSession.durationTimer) {
      clearInterval(callSession.durationTimer);
      callSession.durationTimer = null;
    }
    if (callSession.pc) {
      try {
        callSession.pc.ontrack = null;
        callSession.pc.onicecandidate = null;
        callSession.pc.onconnectionstatechange = null;
        callSession.pc.close();
      } catch { }
      callSession.pc = null;
    }
    if (callSession.localStream) {
      callSession.localStream.getTracks().forEach((t) => t.stop());
      callSession.localStream = null;
    }
    if (els.callRemoteAudio) {
      els.callRemoteAudio.srcObject = null;
    }
    callSession.callId = null;
    callSession.status = 'idle';
    callSession.isCaller = false;
    callSession.partner = null;
    callSession.offer = null;
    callSession.muted = false;
    callSession.pendingOutgoingCandidates = [];
    callSession.appliedRemoteCandidates = new Set();
    callSession.remoteDescriptionSet = false;
    callSession.connectedAt = 0;
    renderCallOverlay();
    if (!silent && state.token) {
      setCallPollCadence(2200);
    }
  }

  function setupPeerConnection() {
    if (typeof RTCPeerConnection === 'undefined') {
      throw new Error('Voice calling is not supported in this browser.');
    }
    const pc = new RTCPeerConnection(CALL_ICE_CONFIG);
    if (callSession.localStream) {
      callSession.localStream.getTracks().forEach((track) => {
        pc.addTrack(track, callSession.localStream);
      });
    }
    pc.ontrack = (event) => {
      if (els.callRemoteAudio && event.streams && event.streams[0]) {
        els.callRemoteAudio.srcObject = event.streams[0];
        els.callRemoteAudio.play().catch(() => { });
      }
    };
    pc.onicecandidate = (event) => {
      if (!event.candidate) return;
      const cand = event.candidate.toJSON ? event.candidate.toJSON() : event.candidate;
      if (callSession.callId) {
        api(`/api/calls/${encodeURIComponent(callSession.callId)}/candidate`, {
          method: 'POST',
          body: JSON.stringify({ candidate: cand })
        }).catch(() => { });
      } else {
        callSession.pendingOutgoingCandidates.push(cand);
      }
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        callSession.status = 'active';
        if (!callSession.connectedAt) callSession.connectedAt = Date.now();
        if (!callSession.durationTimer) {
          callSession.durationTimer = setInterval(renderCallOverlay, 1000);
        }
        renderCallOverlay();
      } else if (pc.connectionState === 'failed') {
        showToast('Call connection failed (network/firewall blocked peer audio).', true);
        endCurrentCall('ended');
      }
    };
    callSession.pc = pc;
    return pc;
  }

  async function flushRemoteCandidates(candidates) {
    if (!callSession.pc || !callSession.remoteDescriptionSet || !Array.isArray(candidates)) return;
    for (const c of candidates) {
      const key = JSON.stringify(c);
      if (callSession.appliedRemoteCandidates.has(key)) continue;
      callSession.appliedRemoteCandidates.add(key);
      try {
        await callSession.pc.addIceCandidate(new RTCIceCandidate(c));
      } catch {
        // ignore stale ICE candidates
      }
    }
  }

  async function startVoiceCall() {
    if (callSession.status !== 'idle') {
      showToast('You already have an active call.', true);
      return;
    }
    const partnerId = state.activeMessageStaffId;
    const thread = (state.messageThreads || []).find((t) => (t.partnerId || t.staffId) === partnerId);
    if (!partnerId || !thread) {
      showToast('Select a conversation to call.', true);
      return;
    }
    if (thread.canSend === false) {
      showToast('Calling this user is disabled by Admin permissions.', true);
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof RTCPeerConnection === 'undefined') {
      showToast('Voice calls require localhost or HTTPS with microphone access.', true);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      callSession.localStream = stream;
      callSession.isCaller = true;
      callSession.partner = { fullName: thread.title, email: thread.subtitle, avatarUrl: thread.avatarUrl };
      callSession.status = 'calling';
      renderCallOverlay();

      const pc = setupPeerConnection();
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const res = await api('/api/calls/start', {
        method: 'POST',
        body: JSON.stringify({
          calleeId: partnerId,
          offer: { type: offer.type, sdp: offer.sdp }
        })
      });
      callSession.callId = res.call.id;
      for (const cand of callSession.pendingOutgoingCandidates) {
        api(`/api/calls/${encodeURIComponent(callSession.callId)}/candidate`, {
          method: 'POST',
          body: JSON.stringify({ candidate: cand })
        }).catch(() => { });
      }
      callSession.pendingOutgoingCandidates = [];
      startRingTone();
      setCallPollCadence(650);
    } catch (err) {
      cleanupActiveCall();
      showToast(err.message || 'Could not start call. Check microphone permission.', true);
    }
  }

  async function acceptIncomingCall() {
    if (callSession.status !== 'incoming' || !callSession.callId || !callSession.offer) return;
    stopRingTone();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      callSession.localStream = stream;
      callSession.status = 'connecting';
      renderCallOverlay();

      const pc = setupPeerConnection();
      await pc.setRemoteDescription(new RTCSessionDescription(callSession.offer));
      callSession.remoteDescriptionSet = true;

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      const res = await api(`/api/calls/${encodeURIComponent(callSession.callId)}/answer`, {
        method: 'POST',
        body: JSON.stringify({ answer: { type: answer.type, sdp: answer.sdp } })
      });
      callSession.connectedAt = Date.now();
      callSession.status = 'active';
      if (!callSession.durationTimer) {
        callSession.durationTimer = setInterval(renderCallOverlay, 1000);
      }
      await flushRemoteCandidates(res.call && res.call.remoteCandidates);
      renderCallOverlay();
      setCallPollCadence(900);
    } catch (err) {
      showToast(err.message || 'Could not answer call.', true);
      await endCurrentCall('ended');
    }
  }

  async function endCurrentCall(reason = 'ended') {
    const cid = callSession.callId;
    cleanupActiveCall();
    if (cid && state.token) {
      await api(`/api/calls/${encodeURIComponent(cid)}/end`, {
        method: 'POST',
        body: JSON.stringify({ reason })
      }).catch(() => { });
      loadCallHistory(true);
      if (els.viewMessages && !els.viewMessages.classList.contains('hidden') && state.activeMessageStaffId) {
        loadActiveThreadMessages(true);
      }
    }
  }

  async function pollCallState() {
    if (!state.token) return;
    try {
      const res = await api('/api/calls/poll');
      const call = res && res.call;
      if (!call) {
        if (callSession.status !== 'idle') {
          cleanupActiveCall();
        }
        return;
      }

      if (call.status === 'ended') {
        const isNewlyEnded = !callSession.handledEndedIds.has(call.id);
        if (isNewlyEnded) {
          callSession.handledEndedIds.add(call.id);
          if (callSession.callId === call.id) {
            const msg =
              call.endReason === 'declined'
                ? 'Call was declined.'
                : call.endReason === 'missed'
                  ? 'Call was not answered.'
                  : 'Call ended.';
            showToast(msg);
          }
          loadCallHistory(true);
          if (els.viewMessages && !els.viewMessages.classList.contains('hidden') && state.activeMessageStaffId) {
            loadActiveThreadMessages(true);
          }
        }
        if (callSession.callId === call.id) {
          cleanupActiveCall();
        }
        return;
      }

      if (call.status === 'ringing' && !call.isCaller && callSession.status === 'idle') {
        callSession.callId = call.id;
        callSession.status = 'incoming';
        callSession.isCaller = false;
        callSession.partner = call.caller;
        callSession.offer = call.offer;
        startRingTone();
        renderCallOverlay();
        setCallPollCadence(700);
        if (!notifiedIncomingCallIds.has(call.id)) {
          notifiedIncomingCallIds.add(call.id);
          const callerName = (call.caller && call.caller.fullName) || 'Team Member';
          sendDeviceNotification({
            title: `📞 Incoming Voice Call from ${callerName}`,
            body: 'Click this notification to open the portal and answer the call.',
            tag: `call-${call.id}`,
            requireInteraction: true,
            partnerId: (call.caller && call.caller.id) || '',
            kind: 'call'
          });
        }
        return;
      }

      if (call.id === callSession.callId) {
        if (call.status === 'active' && call.isCaller && call.answer && !callSession.remoteDescriptionSet && callSession.pc) {
          stopRingTone();
          callSession.status = 'active';
          callSession.connectedAt = Date.now();
          if (!callSession.durationTimer) {
            callSession.durationTimer = setInterval(renderCallOverlay, 1000);
          }
          await callSession.pc.setRemoteDescription(new RTCSessionDescription(call.answer));
          callSession.remoteDescriptionSet = true;
          renderCallOverlay();
          setCallPollCadence(900);
        }
        if (callSession.remoteDescriptionSet) {
          await flushRemoteCandidates(call.remoteCandidates);
        }
      }
    } catch {
      // background call poll errors are non-fatal
    }
  }

  if (els.chatCallBtn) els.chatCallBtn.addEventListener('click', startVoiceCall);
  if (els.callAcceptBtn) els.callAcceptBtn.addEventListener('click', acceptIncomingCall);
  if (els.callDeclineBtn) els.callDeclineBtn.addEventListener('click', () => endCurrentCall('declined'));
  if (els.callHangupBtn) els.callHangupBtn.addEventListener('click', () => endCurrentCall('ended'));
  if (els.callMuteBtn) {
    els.callMuteBtn.addEventListener('click', () => {
      if (!callSession.localStream) return;
      callSession.muted = !callSession.muted;
      callSession.localStream.getAudioTracks().forEach((t) => {
        t.enabled = !callSession.muted;
      });
      renderCallOverlay();
    });
  }
  if (els.notifRefreshBtn) {
    els.notifRefreshBtn.addEventListener('click', async () => {
      els.notifRefreshBtn.disabled = true;
      try {
        await loadNotifications(false);
        renderNotifications();
        showToast('Notifications refreshed.');
      } finally {
        els.notifRefreshBtn.disabled = false;
      }
    });
  }
  els.notifCloseBtn.addEventListener('click', closeNotifDrawer);
  els.notifBackdrop.addEventListener('click', closeNotifDrawer);

  document.querySelectorAll('[data-notif-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.notifFilter = btn.dataset.notifFilter || 'all';
      renderNotifications();
    });
  });

  els.notifMarkAllBtn.addEventListener('click', () => {
    const readSet = getReadNotifSet();
    (state.notifications || []).forEach((n) => readSet.add(n.id));
    saveReadNotifSet(readSet);
    updateNotifBadges();
    renderNotifications();
    showToast('All notifications marked as read.');
  });

  if (els.notifClearAllBtn) {
    els.notifClearAllBtn.addEventListener('click', async () => {
      if (!(state.notifications || []).length) return;
      if (!window.confirm('Delete all notifications?')) return;
      els.notifClearAllBtn.disabled = true;
      try {
        await api('/api/notifications', { method: 'DELETE' });
        state.notifications = [];
        state.knownNotifIds = new Set();
        saveReadNotifSet(new Set());
        updateNotifBadges();
        renderNotifications();
        showToast('All notifications deleted.');
      } catch (err) {
        showToast(err.message || 'Could not delete notifications.', true);
      } finally {
        els.notifClearAllBtn.disabled = false;
      }
    });
  }

  els.notifList.addEventListener('click', async (e) => {
    const delBtn = e.target.closest('button[data-delete-notif-id]');
    if (delBtn) {
      const notifId = delBtn.dataset.deleteNotifId;
      if (!notifId) return;
      delBtn.disabled = true;
      try {
        await api(`/api/notifications/${encodeURIComponent(notifId)}`, { method: 'DELETE' });
        state.notifications = (state.notifications || []).filter((n) => n.id !== notifId);
        state.knownNotifIds.delete(notifId);
        const readSet = getReadNotifSet();
        if (readSet.delete(notifId)) saveReadNotifSet(readSet);
        updateNotifBadges();
        renderNotifications();
        showToast('Notification deleted.');
      } catch (err) {
        delBtn.disabled = false;
        showToast(err.message || 'Could not delete notification.', true);
      }
      return;
    }
    const btn = e.target.closest('button[data-notif-id]');
    if (!btn) return;
    await handleNotifClick(btn.dataset.notifId);
  });

  els.navUsersBtn.addEventListener('click', async () => {
    if (!confirmDiscardIfDirty()) return;
    await openUsersView();
  });
  if (els.navAuditBtn) {
    els.navAuditBtn.addEventListener('click', async () => {
      if (!confirmDiscardIfDirty()) return;
      await openAuditView();
    });
  }
  if (els.auditBackBtn) {
    els.auditBackBtn.addEventListener('click', async () => {
      await openDashboard();
    });
  }
  if (els.auditRefreshBtn) {
    els.auditRefreshBtn.addEventListener('click', async () => {
      els.auditRefreshBtn.disabled = true;
      try {
        await loadAuditTrail(false);
        showToast('Audit history refreshed.');
      } finally {
        els.auditRefreshBtn.disabled = false;
      }
    });
  }
  if (els.auditSearchInput) {
    els.auditSearchInput.addEventListener('input', renderAuditTrail);
  }
  document.querySelectorAll('[data-audit-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.auditActionFilter = btn.dataset.auditAction || 'all';
      renderAuditTrail();
    });
  });
  document.querySelectorAll('[data-audit-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.auditTypeFilter = btn.dataset.auditType || 'all';
      renderAuditTrail();
    });
  });
  els.usersBackBtn.addEventListener('click', () => switchView('contracts'));
  els.usersRefreshBtn.addEventListener('click', async () => {
    const prevText = els.usersRefreshBtn.textContent;
    els.usersRefreshBtn.disabled = true;
    els.usersRefreshBtn.textContent = 'Refreshing...';
    try {
      await loadAdminUsers(true);
      showToast('User list refreshed.');
    } finally {
      els.usersRefreshBtn.disabled = false;
      els.usersRefreshBtn.textContent = prevText || 'Refresh List';
    }
  });

  document.querySelectorAll('[data-user-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.userFilter = btn.dataset.userFilter || 'all';
      renderAdminUsers();
    });
  });

  els.usersTbody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-user-action]');
    if (!btn) return;
    const action = btn.dataset.userAction;
    const id = btn.dataset.userId;
    if (!id) return;

    const target = state.adminUsers.find((u) => u.id === id);
    const label = target ? `${target.fullName} (${target.email})` : 'this account';

    if (action === 'permissions') {
      openPermissionsModal(id);
      return;
    }

    if (
      action === 'issue-reset' &&
      !window.confirm(
        `Issue a 15-minute one-time password reset code for ${label}?\n\nOnly issue this after confirming the staff member personally requested a password reset.`
      )
    ) {
      return;
    }
    if (action === 'reject' && !window.confirm(`Reject account for ${label}? They will not be able to sign in.`)) {
      return;
    }
    if (action === 'delete' && !window.confirm(`Delete account for ${label}? This cannot be undone.`)) {
      return;
    }

    try {
      if (action === 'issue-reset') {
        const res = await api(`/api/admin/users/${encodeURIComponent(id)}/issue-reset-code`, { method: 'POST' });
        await loadAdminUsers();
        openSecretModal({
          eyebrow: 'STAFF ONE-TIME RESET CODE',
          title: `Reset Code for ${target ? target.fullName : 'Staff'}`,
          desc: 'Share this code privately with the staff member. They can enter it under Forgot Password → "2. Have Code".',
          code: res.resetCode,
          extraText: `Account: ${target ? target.email : ''} · Expires in 15 minutes (${res.expiresAt ? new Date(res.expiresAt).toLocaleTimeString() : ''})`,
          filename: `reset-code-${target ? target.email : 'staff'}.txt`
        });
        return;
      } else if (action === 'dismiss-reset') {
        await api(`/api/admin/users/${encodeURIComponent(id)}/dismiss-reset`, { method: 'POST' });
        showToast('Password reset request dismissed.');
      } else if (action === 'approve') {
        await api(`/api/admin/users/${encodeURIComponent(id)}/approve`, { method: 'POST' });
        showToast('Account approved.');
      } else if (action === 'reject') {
        await api(`/api/admin/users/${encodeURIComponent(id)}/reject`, { method: 'POST' });
        showToast('Account rejected.');
      } else if (action === 'delete') {
        await api(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
        showToast('Account deleted.');
      }
      await loadAdminUsers();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  els.permCloseBtn.addEventListener('click', closePermissionsModal);
  els.permCancelBtn.addEventListener('click', closePermissionsModal);
  els.permModal.addEventListener('click', (e) => {
    if (e.target === els.permModal) closePermissionsModal();
  });

  [els.permCreate, els.permEdit, els.permDelete].forEach((cb) => {
    cb.addEventListener('change', () => {
      if (cb.checked) els.permRead.checked = true;
    });
  });

  document.querySelectorAll('[data-perm-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = btn.dataset.permPreset;
      if (preset === 'read-only') {
        els.permRead.checked = true;
        els.permCreate.checked = false;
        els.permEdit.checked = false;
        els.permDelete.checked = false;
      } else if (preset === 'edit') {
        els.permRead.checked = true;
        els.permCreate.checked = true;
        els.permEdit.checked = true;
        els.permDelete.checked = false;
      } else if (preset === 'edit-delete') {
        els.permRead.checked = true;
        els.permCreate.checked = false;
        els.permEdit.checked = true;
        els.permDelete.checked = true;
      } else if (preset === 'full') {
        els.permRead.checked = true;
        els.permCreate.checked = true;
        els.permEdit.checked = true;
        els.permDelete.checked = true;
      }
    });
  });

  els.permSaveBtn.addEventListener('click', async () => {
    const id = state.editingPermUserId;
    if (!id) return;
    const target = state.adminUsers.find((u) => u.id === id);
    const permissions = {
      canRead: els.permRead.checked,
      canCreate: els.permCreate.checked,
      canEdit: els.permEdit.checked,
      canDelete: els.permDelete.checked,
      canMessageAdmin: els.permMsgAdmin.checked,
      canMessageStaff: els.permMsgStaff.checked
    };
    try {
      if (target && target.status === 'pending') {
        await api(`/api/admin/users/${encodeURIComponent(id)}/approve`, {
          method: 'POST',
          body: JSON.stringify({ permissions })
        });
        showToast('Account approved with selected permissions.');
      } else {
        await api(`/api/admin/users/${encodeURIComponent(id)}/permissions`, {
          method: 'PUT',
          body: JSON.stringify({ permissions })
        });
        showToast('Staff permissions updated.');
      }
      closePermissionsModal();
      await loadAdminUsers();
      if (!els.viewMessages.classList.contains('hidden')) {
        await loadMessageSummary(true);
        renderChatThreadHeader();
      }
    } catch (err) {
      showToast(err.message, true);
    }
  });

  els.sideContractsList.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-side-contract-id]');
    if (!btn) return;
    if (!confirmDiscardIfDirty()) return;
    await openContractList(btn.dataset.sideContractId);
  });

  els.navDashboardBtn.addEventListener('click', async () => {
    if (!confirmDiscardIfDirty()) return;
    await openDashboard();
  });

  els.dashAllContractsBtn.addEventListener('click', () => {
    state.activeContractId = null;
    state.activeContract = null;
    switchView('contracts');
  });

  els.dashNewContractBtn.addEventListener('click', () => openSettings(null));
  els.dashPendingUsersAlert.addEventListener('click', async () => {
    await openUsersView();
  });
  els.dashContractsSearch.addEventListener('input', renderDashboard);

  els.dashContractsTbody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-dash-contract]');
    if (!btn) return;
    const action = btn.dataset.dashContract;
    const contractId = btn.dataset.contractId;
    if (!contractId) return;

    if (action === 'open') {
      await openContractList(contractId);
    } else if (action === 'add') {
      await loadContractWorkspace(contractId);
      openNewForm();
    } else if (action === 'settings') {
      state.activeContractId = contractId;
      state.activeContract = state.contracts.find((c) => c.id === contractId) || null;
      openSettings(contractId);
    }
  });

  els.dashRecentList.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-recent-id]');
    if (!btn) return;
    if (!hasPermission('canRead')) {
      showToast('Read permission is required to view detailed contractor forms.', true);
      return;
    }
    const contractId = btn.dataset.recentContractId;
    const contractorId = btn.dataset.recentId;
    if (!contractId || !contractorId) return;
    await loadContractWorkspace(contractId);
    openSummary(contractorId);
  });

  if (els.dashValidityAlertsList) {
    els.dashValidityAlertsList.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-alert-contractor-id]');
      if (!btn) return;
      if (!hasPermission('canRead')) {
        showToast('Read permission is required to view detailed contractor forms.', true);
        return;
      }
      const contractId = btn.dataset.alertContractId;
      const contractorId = btn.dataset.alertContractorId;
      if (!contractId || !contractorId) return;
      await loadContractWorkspace(contractId);
      openSummary(contractorId);
    });
  }

  if (els.formValidityAlertBanner) {
    els.formValidityAlertBanner.addEventListener('click', (e) => {
      const jumpBtn = e.target.closest('button[data-jump-section]');
      if (!jumpBtn) return;
      const idx = Number(jumpBtn.dataset.jumpSection);
      if (Number.isInteger(idx) && idx >= 0 && idx < SECTIONS.length) {
        state.activeSectionIndex = idx;
        renderForm();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  }

  els.navContractsBtn.addEventListener('click', () => {
    if (!confirmDiscardIfDirty()) return;
    state.activeContractId = null;
    state.activeContract = null;
    switchView('contracts');
  });

  els.navListBtn.addEventListener('click', () => {
    if (!confirmDiscardIfDirty()) return;
    switchView('list');
  });
  if (els.navCompareBtn) {
    els.navCompareBtn.addEventListener('click', () => {
      if (!confirmDiscardIfDirty()) return;
      openCompareView();
    });
  }
  if (els.listCompareBtn) {
    els.listCompareBtn.addEventListener('click', () => openCompareView());
  }
  if (els.compareBackBtn) {
    els.compareBackBtn.addEventListener('click', () => switchView('list'));
  }
  if (els.comparePrintBtn) {
    els.comparePrintBtn.addEventListener('click', () => window.print());
  }
  if (els.compareSheet) {
    els.compareSheet.addEventListener('change', (e) => {
      const cb = e.target.closest('input[data-compare-toggle-id]');
      if (!cb) return;
      const checkedIds = Array.from(
        els.compareSheet.querySelectorAll('input[data-compare-toggle-id]:checked')
      ).map((el) => el.dataset.compareToggleId);
      if (checkedIds.length === 0) {
        cb.checked = true;
        showToast('Keep at least 1 bidder selected for comparison.', true);
        return;
      }
      state.compareSelectedIds = checkedIds;
      renderCompareView();
    });
    els.compareSheet.addEventListener('click', (e) => {
      const filterBtn = e.target.closest('button[data-compare-filter]');
      if (filterBtn) {
        state.compareFilter = filterBtn.dataset.compareFilter || 'all';
        renderCompareView();
        return;
      }
      const presetBtn = e.target.closest('button[data-compare-preset]');
      if (presetBtn) {
        const preset = presetBtn.dataset.comparePreset;
        if (preset === 'responsive') {
          const respIds = (state.contractors || [])
            .filter((c) => c.qualification === 'Responsive')
            .map((c) => String(c.id));
          if (respIds.length === 0) {
            showToast('No Responsive bidders in this contract yet.', true);
            return;
          }
          state.compareSelectedIds = respIds;
        } else {
          state.compareSelectedIds = null;
        }
        renderCompareView();
        return;
      }
      const sumBtn = e.target.closest('button[data-compare-summary-id]');
      if (sumBtn) {
        openSummary(sumBtn.dataset.compareSummaryId);
        return;
      }
      const actBtn = e.target.closest('button[data-compare-action="back-list"]');
      if (actBtn) {
        switchView('list');
      }
    });
  }
  els.backToListBtn.addEventListener('click', () => {
    if (!confirmDiscardIfDirty()) return;
    switchView('list');
  });
  els.summaryBackBtn.addEventListener('click', () => switchView('list'));

  els.settingsBackBtn.addEventListener('click', () => {
    if (!confirmDiscardIfDirty()) return;
    if (state.editingContractId && state.activeContractId === state.editingContractId) {
      switchView('list');
    } else {
      switchView('contracts');
    }
  });
  els.settingsCancelBtn.addEventListener('click', () => {
    if (!confirmDiscardIfDirty()) return;
    if (state.editingContractId && state.activeContractId === state.editingContractId) {
      switchView('list');
    } else {
      switchView('contracts');
    }
  });

  els.navAddContractBtn.addEventListener('click', () => {
    if (!confirmDiscardIfDirty()) return;
    openSettings(null);
  });
  els.contractsNewBtn.addEventListener('click', () => {
    if (!confirmDiscardIfDirty()) return;
    openSettings(null);
  });
  els.navSettingsBtn.addEventListener('click', () => {
    if (!confirmDiscardIfDirty()) return;
    openSettings(state.activeContractId);
  });
  els.openSettingsInlineBtn.addEventListener('click', () => openSettings(state.activeContractId));

  els.navAddBtn.addEventListener('click', () => {
    if (!confirmDiscardIfDirty()) return;
    openNewForm();
  });
  els.listAddContractorBtn.addEventListener('click', openNewForm);

  els.contractSearchInput.addEventListener('input', renderContractsGrid);
  els.searchInput.addEventListener('input', renderContractorsList);

  els.contractsEmpty.addEventListener('click', (e) => {
    if (e.target && e.target.id === 'clear-contract-search-btn') {
      els.contractSearchInput.value = '';
      renderContractsGrid();
      els.contractSearchInput.focus();
    }
  });

  els.contractorsEmpty.addEventListener('click', (e) => {
    if (e.target && e.target.id === 'clear-contractor-search-btn') {
      els.searchInput.value = '';
      renderContractorsList();
      els.searchInput.focus();
    }
  });

  els.contractsGrid.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-contract-action]');
    if (!btn) return;
    const action = btn.dataset.contractAction;
    const contractId = btn.dataset.contractId;

    if (action === 'open') {
      await openContractList(contractId);
    } else if (action === 'settings') {
      state.activeContractId = contractId;
      state.activeContract = state.contracts.find((c) => c.id === contractId) || null;
      openSettings(contractId);
    } else if (action === 'delete') {
      const target = state.contracts.find((c) => c.id === contractId);
      const label = target ? target.contractNumber : 'this contract';
      if (!window.confirm(`Delete Contract "${label}" and all its entered contractors? This cannot be undone.`)) return;
      try {
        await api(`/api/contracts/${encodeURIComponent(contractId)}`, { method: 'DELETE' });
        await loadContracts();
        showToast('Contract deleted.');
      } catch (err) {
        showToast(err.message, true);
      }
    }
  });

  els.contractorsTbody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;

    if (action === 'edit') openEditForm(id);
    else if (action === 'summary') openSummary(id);
    else if (action === 'delete') {
      const target = state.contractors.find((c) => c.id === id);
      const name = target ? target.bidderName : 'this contractor';
      if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
      try {
        await api(`/api/contracts/${encodeURIComponent(state.activeContractId)}/contractors/${encodeURIComponent(id)}`, {
          method: 'DELETE'
        });
        await loadContracts();
        await loadContractWorkspace(state.activeContractId);
        showToast('Contractor deleted.');
      } catch (err) {
        showToast(err.message, true);
      }
    }
  });

  els.sectionNav.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-section-idx]');
    if (!btn) return;
    const nextIdx = Number(btn.dataset.sectionIdx);
    if (nextIdx === state.activeSectionIndex) return;
    state.activeSectionIndex = nextIdx;
    renderForm();
    pushRoute('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  els.prevSectionBtn.addEventListener('click', () => {
    if (state.activeSectionIndex > 0) {
      state.activeSectionIndex -= 1;
      renderForm();
      pushRoute('form');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      if (!confirmDiscardIfDirty()) return;
      switchView('list');
    }
  });

  els.nextSectionBtn.addEventListener('click', () => {
    if (state.activeSectionIndex < SECTIONS.length - 1) {
      state.activeSectionIndex += 1;
      renderForm();
      pushRoute('form');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  window.addEventListener('popstate', () => {
    if (!state.token) {
      const rawHash = (window.location.hash || '').replace(/^#/, '');
      if (rawHash === 'login' || rawHash === 'register' || rawHash === 'setup') {
        showLogin(rawHash === 'setup' && !state.setupRequired ? 'login' : rawHash, { skipHistory: true });
      } else {
        showLanding({ skipHistory: true });
      }
      return;
    }
    applyRouteFromHash().catch((err) => showToast(err.message, true));
  });

  let cidaLookupTimer = null;
  els.formFieldsContainer.addEventListener('input', (e) => {
    const fieldKey = e.target.dataset.fieldKey;
    const commentKey = e.target.dataset.commentKey;
    if (fieldKey) {
      state.isDirty = true;
      if (e.target.dataset.dateField === '1') {
        const norm = normalizeDateInput(e.target.value);
        state.formData[fieldKey] = norm || e.target.value.trim();
        const pickerEl = els.formFieldsContainer.querySelector(`[data-date-picker-for="${fieldKey}"]`);
        if (pickerEl) pickerEl.value = norm || '';
      } else {
        state.formData[fieldKey] = e.target.value;
      }
      refreshLiveCalculations();
      if (fieldKey === 'cidaRegNo') {
        clearTimeout(cidaLookupTimer);
        const typed = e.target.value.trim();
        const existingHere = typed
          ? state.contractors.find(
            (c) =>
              c.id !== state.editingId &&
              String(c.cidaRegNo || '').trim().toLowerCase() === typed.toLowerCase()
          )
          : null;
        const wasDup = Boolean(state.duplicateInCurrentContract);
        if (existingHere) {
          state.matchedCidaProfile = null;
          state.duplicateInCurrentContract = existingHere;
          if (!state.editingId) {
            state.activeSectionIndex = 0;
            renderForm();
            const cidaEl = els.formFieldsContainer.querySelector('[data-field-key="cidaRegNo"]');
            if (cidaEl) {
              cidaEl.focus();
              const len = cidaEl.value.length;
              cidaEl.setSelectionRange(len, len);
            }
          } else {
            updateCidaBannerInDom();
          }
          return;
        }
        state.duplicateInCurrentContract = null;
        if (wasDup && !state.editingId) {
          renderForm();
          const cidaEl = els.formFieldsContainer.querySelector('[data-field-key="cidaRegNo"]');
          if (cidaEl) {
            cidaEl.focus();
            const len = cidaEl.value.length;
            cidaEl.setSelectionRange(len, len);
          }
        }
        if (!state.editingId) {
          const isKnownMatch = state.knownCidaProfiles.some(
            (p) => String(p.cidaRegNo || '').trim().toLowerCase() === typed.toLowerCase()
          );
          if (isKnownMatch) {
            cidaLookupTimer = setTimeout(() => lookupAndAutofillCida(typed, false), 150);
          } else {
            state.matchedCidaProfile = null;
            updateCidaBannerInDom();
          }
        } else {
          updateSaveButtonState();
        }
      }
    } else if (commentKey) {
      state.isDirty = true;
      state.formData.comments = state.formData.comments || {};
      state.formData.comments[commentKey] = e.target.value;
    }
  });

  els.formFieldsContainer.addEventListener('change', (e) => {
    const pickerKey = e.target.dataset.datePickerFor;
    if (pickerKey) {
      const norm = normalizeDateInput(e.target.value);
      const dmy = formatDateDMY(norm);
      const textEl = els.formFieldsContainer.querySelector(`[data-field-key="${pickerKey}"]`);
      if (textEl) textEl.value = dmy;
      state.isDirty = true;
      state.formData[pickerKey] = norm || '';
      refreshLiveCalculations();
      return;
    }
    const fieldKey = e.target.dataset.fieldKey;
    const flagKey = e.target.dataset.flagKey;
    if (fieldKey) {
      state.isDirty = true;
      if (e.target.dataset.dateField === '1') {
        const norm = normalizeDateInput(e.target.value);
        if (norm) {
          e.target.value = formatDateDMY(norm);
          state.formData[fieldKey] = norm;
        } else {
          state.formData[fieldKey] = e.target.value.trim();
        }
        const pEl = els.formFieldsContainer.querySelector(`[data-date-picker-for="${fieldKey}"]`);
        if (pEl) pEl.value = norm || '';
      } else {
        state.formData[fieldKey] = e.target.value;
      }
      refreshLiveCalculations();
      if (fieldKey === 'cidaRegNo' && !state.editingId) {
        lookupAndAutofillCida(e.target.value, false);
      }
    } else if (flagKey) {
      state.isDirty = true;
      state.formData.flags = state.formData.flags || {};
      state.formData.flags[flagKey] = e.target.value;
      const card = els.formFieldsContainer.querySelector(`[data-card-key="${flagKey}"]`);
      if (card) {
        card.classList.remove('flag-highlight', 'flag-issue');
        if (e.target.value === 'highlight') card.classList.add('flag-highlight');
        if (e.target.value === 'issue') card.classList.add('flag-issue');
      }
    }
  });

  els.formFieldsContainer.addEventListener('click', (e) => {
    if (e.target && e.target.dataset && e.target.dataset.datePickerFor) {
      try {
        if (typeof e.target.showPicker === 'function') e.target.showPicker();
      } catch { }
      return;
    }
    const clearKey = e.target && e.target.dataset && e.target.dataset.clearDateKey;
    if (clearKey) {
      const dateEl = els.formFieldsContainer.querySelector(`[data-field-key="${clearKey}"]`);
      if (dateEl) dateEl.value = '';
      const pickerEl = els.formFieldsContainer.querySelector(`[data-date-picker-for="${clearKey}"]`);
      if (pickerEl) pickerEl.value = '';
      state.isDirty = true;
      state.formData[clearKey] = '';
      refreshLiveCalculations();
      return;
    }
    if (e.target && e.target.id === 'cida-lookup-btn') {
      lookupAndAutofillCida(state.formData.cidaRegNo, true);
    } else if (e.target && e.target.id === 'open-existing-cida-btn') {
      const existingId = e.target.dataset.existingId;
      if (existingId) openEditForm(existingId);
    } else if (e.target && e.target.id === 'summary-existing-cida-btn') {
      const existingId = e.target.dataset.existingId;
      if (existingId) openSummary(existingId);
    } else if (e.target && e.target.id === 'reset-duplicate-cida-btn') {
      state.duplicateInCurrentContract = null;
      state.formData.cidaRegNo = '';
      renderForm();
      const cidaEl = els.formFieldsContainer.querySelector('[data-field-key="cidaRegNo"]');
      if (cidaEl) cidaEl.focus();
    }
  });

  function handleSettingsFieldChange(e) {
    const pickerKey = e.target.dataset.cfgPickerFor;
    if (pickerKey) {
      const norm = normalizeDateInput(e.target.value);
      const dmy = formatDateDMY(norm);
      const textEl = els.settingsFieldsContainer.querySelector(`[data-cfg-key="${pickerKey}"]`);
      if (textEl) {
        textEl.value = dmy;
        textEl.dataset.touched = '1';
        delete textEl.dataset.legacyVal;
      }
      const prev = els.settingsFieldsContainer.querySelector(`[data-cfg-preview="${pickerKey}"]`);
      if (prev) {
        prev.textContent = dmy ? `Format (DD-MM-YYYY): ${dmy}` : 'Format: DD-MM-YYYY (e.g. 21-12-2026)';
      }
      state.isDirty = true;
      return;
    }
    const cfgKey = e.target.dataset.cfgKey;
    if (!cfgKey) return;
    state.isDirty = true;
    e.target.dataset.touched = '1';
    delete e.target.dataset.legacyVal;
    if (cfgKey === 'specialty') {
      const tempCfg = { requirements: { specialty: e.target.value } };
      for (const cf of CONFIG_FIELDS) {
        if (!cf.hideWhenBridge) continue;
        const card = els.settingsFieldsContainer.querySelector(`[data-cfg-card="${cf.key}"]`);
        if (card) {
          card.classList.toggle('hidden', !isFieldVisibleForContext(cf, {}, tempCfg));
        }
      }
    }
    if (e.target.type === 'number') {
      const prev = els.settingsFieldsContainer.querySelector(`[data-cfg-preview="${cfgKey}"]`);
      if (prev) {
        const n = toNum(e.target.value);
        prev.textContent = n !== null ? `Formatted: ${formatNumber(n)}` : '';
      }
    } else if (e.target.dataset.cfgDate === '1') {
      const norm = normalizeDateInput(e.target.value);
      const pickerEl = els.settingsFieldsContainer.querySelector(`[data-cfg-picker-for="${cfgKey}"]`);
      if (pickerEl) pickerEl.value = norm || '';
      if (e.type === 'change' && norm) {
        e.target.value = formatDateDMY(norm);
      }
      const prev = els.settingsFieldsContainer.querySelector(`[data-cfg-preview="${cfgKey}"]`);
      if (prev) {
        const dmy = formatDateDMY(norm);
        if (dmy) prev.textContent = `Format (DD-MM-YYYY): ${dmy}`;
        else if (e.target.value.trim()) prev.textContent = 'Enter valid DD-MM-YYYY (e.g. 21-12-2026) or pick from calendar.';
        else prev.textContent = 'Format: DD-MM-YYYY (e.g. 21-12-2026)';
      }
    }
  }

  els.settingsFieldsContainer.addEventListener('input', handleSettingsFieldChange);
  els.settingsFieldsContainer.addEventListener('change', handleSettingsFieldChange);

  els.settingsFieldsContainer.addEventListener('click', (e) => {
    if (e.target && e.target.dataset && e.target.dataset.cfgPickerFor) {
      try {
        if (typeof e.target.showPicker === 'function') e.target.showPicker();
      } catch { }
      return;
    }
    const clearCfgKey = e.target && e.target.dataset && e.target.dataset.clearCfgDate;
    if (clearCfgKey) {
      const dateEl = els.settingsFieldsContainer.querySelector(`[data-cfg-key="${clearCfgKey}"]`);
      if (dateEl) {
        dateEl.value = '';
        dateEl.dataset.touched = '1';
        delete dateEl.dataset.legacyVal;
      }
      const pickerEl = els.settingsFieldsContainer.querySelector(`[data-cfg-picker-for="${clearCfgKey}"]`);
      if (pickerEl) pickerEl.value = '';
      const prev = els.settingsFieldsContainer.querySelector(`[data-cfg-preview="${clearCfgKey}"]`);
      if (prev) prev.textContent = 'Format: DD-MM-YYYY (e.g. 21-12-2026)';
      state.isDirty = true;
      return;
    }
    if (!e.target || e.target.id !== 'auto-calc-est-btn') return;
    const getVal = (k) => {
      const el = els.settingsFieldsContainer.querySelector(`[data-cfg-key="${k}"]`);
      return el ? toNum(el.value) || 0 : 0;
    };
    const total = getVal('engineerEstimateWithPs');
    const phys = getVal('engineerEstimatePhysicalCont');
    const price = getVal('engineerEstimatePriceCont');
    const ps = getVal('engineerEstimateProvisionalSum');
    if (total <= 0) {
      showToast("Enter Engineer's Estimate with PS & Contingencies first.", true);
      return;
    }
    const subTotal1 = Math.round((total - phys - price - ps + Number.EPSILON) * 100) / 100;
    const subInput = els.settingsFieldsContainer.querySelector('[data-cfg-key="engineerEstimateSubTotal1"]');
    if (subInput) {
      subInput.value = String(subTotal1);
      state.isDirty = true;
      const prev = els.settingsFieldsContainer.querySelector('[data-cfg-preview="engineerEstimateSubTotal1"]');
      if (prev) prev.textContent = `Formatted: ${formatNumber(subTotal1)}`;
      showToast(`Sub Total 1 set to Rs. ${formatNumber(subTotal1)}`);
    }
  });

  els.saveTopBtn.addEventListener('click', saveCurrentForm);
  els.contractorForm.addEventListener('submit', (e) => {
    e.preventDefault();
    saveCurrentForm();
  });

  els.settingsSaveTopBtn.addEventListener('click', saveSettings);
  els.settingsForm.addEventListener('submit', (e) => {
    e.preventDefault();
    saveSettings();
  });

  els.summaryEditBtn.addEventListener('click', () => {
    if (state.summaryId) openEditForm(state.summaryId);
  });
  els.summaryPrintBtn.addEventListener('click', () => window.print());

  if (els.formDocsPanel) {
    els.formDocsPanel.addEventListener('click', (e) => handleDocsPanelClick(e, state.editingId));
    els.formDocsPanel.addEventListener('change', async (e) => {
      if (e.target && e.target.id === 'form-doc-file' && e.target.files && e.target.files[0]) {
        await handleContractorDocUpload('form', e.target.files[0], state.editingId);
      }
    });
  }
  if (els.summaryDocsPanel) {
    els.summaryDocsPanel.addEventListener('click', (e) => handleDocsPanelClick(e, state.summaryId));
    els.summaryDocsPanel.addEventListener('change', async (e) => {
      if (e.target && e.target.id === 'summary-doc-file' && e.target.files && e.target.files[0]) {
        await handleContractorDocUpload('summary', e.target.files[0], state.summaryId);
      }
    });
  }

  if (els.dashDeviceNotifBtn) els.dashDeviceNotifBtn.addEventListener('click', requestDeviceNotificationPermission);
  if (els.messagesDeviceNotifBtn) els.messagesDeviceNotifBtn.addEventListener('click', requestDeviceNotificationPermission);
  if (els.profileEnableNotifBtn) els.profileEnableNotifBtn.addEventListener('click', requestDeviceNotificationPermission);
  if (els.profileTestNotifBtn) {
    els.profileTestNotifBtn.addEventListener('click', async () => {
      let pushRes = { sent: 0 };
      try {
        await ensureWebPushSubscribed(false);
        pushRes = await api('/api/push/test', { method: 'POST' });
      } catch {}
      if (!pushRes || !pushRes.sent) {
        await sendDeviceNotification({
          title: '🔔 Test Notification · RDA L1 Portal',
          body: 'Incoming calls and chat messages will pop up on your device like this.',
          tag: `test-${Date.now()}`
        });
      }
      playMessageChime();
      showToast(
        pushRes && pushRes.sent
          ? 'Background OS Push notification sent to your device!'
          : 'Local browser test notification sent. (Minimize browser or check Windows Notification Settings to confirm banner appears.)'
      );
    });
  }

  let deferredInstallPrompt = null;

  function isAppStandalone() {
    if (typeof window === 'undefined') return false;
    const nav = window.navigator || (typeof navigator !== 'undefined' ? navigator : null);
    return (
      Boolean(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      Boolean(nav && nav.standalone === true)
    );
  }

  function isIosSafariBrowser() {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    const isIos = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return isIos && !isAppStandalone();
  }

  function updateInstallAppUI() {
    const installed = isAppStandalone();
    const canInstallNative = Boolean(deferredInstallPrompt);
    const showIosHint = isIosSafariBrowser();
    const visible = !installed && (canInstallNative || showIosHint);

    if (els.navInstallAppBtn) {
      els.navInstallAppBtn.classList.toggle('hidden', !visible);
    }
    if (els.landingInstallBtn) {
      els.landingInstallBtn.classList.toggle('hidden', !visible);
      els.landingInstallBtn.textContent = showIosHint && !canInstallNative ? 'How to Install' : 'Install App';
    }
    if (els.authInstallBanner) {
      els.authInstallBanner.classList.toggle('hidden', !visible);
      if (els.authInstallSub) {
        els.authInstallSub.textContent = showIosHint && !canInstallNative
          ? 'On iPhone/iPad: tap Share (⬆️) then "Add to Home Screen".'
          : 'Install this portal directly onto your phone or laptop like a native app.';
      }
      if (els.authInstallBtn) {
        els.authInstallBtn.textContent = showIosHint && !canInstallNative ? 'How to Install' : 'Install App';
      }
    }
  }

  async function triggerInstallApp() {
    if (deferredInstallPrompt) {
      try {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          deferredInstallPrompt = null;
          showToast('Installing RDA L1 Portal app...');
        }
      } catch { }
      updateInstallAppUI();
      return;
    }
    if (isIosSafariBrowser()) {
      showToast('In Safari, tap the Share (⬆️) icon and choose "Add to Home Screen".');
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      updateInstallAppUI();
    });
    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      updateInstallAppUI();
      showToast('RDA L1 Portal installed! You can now open it from your Home Screen or Apps.');
    });
  }
  if (els.landingScreen) {
    els.landingScreen.querySelectorAll('a[data-scroll-target]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const targetEl = document.getElementById(link.dataset.scrollTarget || '');
        if (targetEl) targetEl.scrollIntoView({ behavior: 'smooth' });
      });
    });
  }
  if (els.landingBrandLink) {
    els.landingBrandLink.addEventListener('click', (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }
  const openLandingLogin = () => showLogin(state.setupRequired ? 'setup' : 'login');
  const openLandingRegister = () => showLogin(state.setupRequired ? 'setup' : 'register');
  if (els.landingSigninBtn) els.landingSigninBtn.addEventListener('click', openLandingLogin);
  if (els.landingHeroCtaBtn) els.landingHeroCtaBtn.addEventListener('click', openLandingLogin);
  if (els.landingSecurityCtaBtn) els.landingSecurityCtaBtn.addEventListener('click', openLandingLogin);
  if (els.landingFooterSigninBtn) els.landingFooterSigninBtn.addEventListener('click', openLandingLogin);
  if (els.landingStartBtn) els.landingStartBtn.addEventListener('click', openLandingRegister);
  if (els.landingHeroRegisterBtn) els.landingHeroRegisterBtn.addEventListener('click', openLandingRegister);
  if (els.landingFooterRegisterBtn) els.landingFooterRegisterBtn.addEventListener('click', openLandingRegister);
  if (els.authBackHomeBtn) els.authBackHomeBtn.addEventListener('click', () => showLanding());

  if (els.navInstallAppBtn) els.navInstallAppBtn.addEventListener('click', triggerInstallApp);
  if (els.authInstallBtn) els.authInstallBtn.addEventListener('click', triggerInstallApp);
  if (els.landingInstallBtn) els.landingInstallBtn.addEventListener('click', triggerInstallApp);
  updateInstallAppUI();

  init();
})();
