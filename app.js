/**
 * ==========================================================================
 * Premium To-Do Application - Logic & Dashboard Coordinator
 * Firebase Integrated Backend Version
 * ==========================================================================
 */

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signInWithPopup, signInWithRedirect, getRedirectResult, GoogleAuthProvider, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js';
import { getFirestore, doc, collection, setDoc, deleteDoc, updateDoc, onSnapshot } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';
import { initializeAppCheck, ReCaptchaV3Provider } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-app-check.js';

// --- Firebase Configuration ---
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID
};

// Initialize Firebase services
const app = initializeApp(firebaseConfig);

// Configure Firebase App Check (reCAPTCHA v3)
if (import.meta.env.DEV) {
  // Use debug token in local development
  self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
}

const recaptchaSiteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY;
if (recaptchaSiteKey) {
  try {
    initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(recaptchaSiteKey),
      isTokenAutoRefreshEnabled: true
    });
  } catch (err) {
    console.error("[App Check] Failed to initialize:", err);
  }
} else if (import.meta.env.DEV) {
  console.warn("[App Check] reCAPTCHA Site Key not found. App Check will run in debug mode in development.");
}

const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

document.addEventListener('DOMContentLoaded', () => {
    // --- Application State ---
    let tasks = [];
    let tempSubtasks = [];
    
    // Filters & Sorting state
    let activeCategory = 'all';
    let activeStatus = 'all';
    let searchQuery = '';
    let priorityFilter = 'all';
    let sortBy = 'dateCreated';
    let isSortAscending = false; // Descending by default for newest items first
    let authMode = 'signin'; // 'signin' or 'signup'

    // --- Mock Data (for auto-populating new users) ---
    const mockTasks = [
        {
            id: 'mock-1',
            title: 'Design the glassmorphic dashboard',
            description: 'Implement glassmorphism effect using CSS backdrop-blur and precise border ...',
            category: 'Work',
            priority: 'HIGH',
            dueDate: '2026-06-23',
            completed: true,
            dateCreated: '2026-06-23T08:00:00.000Z',
            subtasks: [
                { id: 'sub-1-1', text: 'Research backdrop-filter support', completed: true },
                { id: 'sub-1-2', text: 'Define HSL color system variables', completed: true },
                { id: 'sub-1-3', text: 'Create background glowing ambient orbs', completed: true }
            ]
        },
        {
            id: 'mock-2',
            title: 'Draft weekly project proposal',
            description: 'Outline key milestones, timelines, and architectural constraints for the new sprint...',
            category: 'Work',
            priority: 'MEDIUM',
            dueDate: '2026-06-24',
            completed: false,
            dateCreated: '2026-06-23T09:15:00.000Z',
            subtasks: [
                { id: 'sub-2-1', text: 'Outline key milestones & timelines', completed: false },
                { id: 'sub-2-2', text: 'Detail architectural constraints', completed: false }
            ]
        },
        {
            id: 'mock-3',
            title: 'Pick up weekend groceries',
            description: 'Organic berries, oat milk, sourdough bread, and coffee beans.',
            category: 'Shopping',
            priority: 'LOW',
            dueDate: '2026-06-27',
            completed: false,
            dateCreated: '2026-06-23T10:30:00.000Z',
            subtasks: []
        },
        {
            id: 'mock-4',
            title: 'Synthesizer brainstorm session',
            description: 'Explore web audio APIs for smooth modal ambient soundscapes.',
            category: 'Ideas',
            priority: 'LOW',
            dueDate: '2026-06-28',
            completed: false,
            dateCreated: '2026-06-23T11:00:00.000Z',
            subtasks: []
        }
    ];

    // --- DOM Elements ---
    const currentDayEl = document.getElementById('current-day');
    const dailyProgressPctEl = document.getElementById('daily-progress-pct');
    const dailyProgressFillEl = document.getElementById('daily-progress-fill');
    
    // Metrics section
    const radialBarEl = document.getElementById('radial-bar');
    const metricsPercentageEl = document.getElementById('metrics-percentage');
    const metricsFractionEl = document.getElementById('metrics-fraction');
    const metricsActiveCountEl = document.getElementById('metrics-active-count');
    const metricsTotalCountEl = document.getElementById('metrics-total-count');

    // Sidebar Category Items
    const categoryItems = document.querySelectorAll('.category-item');
    const countAllEl = document.getElementById('count-all');
    const countWorkEl = document.getElementById('count-work');
    const countPersonalEl = document.getElementById('count-personal');
    const countShoppingEl = document.getElementById('count-shopping');
    const countIdeasEl = document.getElementById('count-ideas');

    // Filters & Sorting Controls
    const searchInput = document.getElementById('search-input');
    const statusTabs = document.querySelectorAll('.status-tab');
    const priorityFilterEl = document.getElementById('priority-filter');
    const sortByEl = document.getElementById('sort-by');
    const sortDirBtn = document.getElementById('sort-dir-btn');
    const backlogCounterEl = document.getElementById('backlog-counter');
    const tasksListContainer = document.getElementById('tasks-list');

    // Task Form elements
    const formCollapsedTrigger = document.getElementById('form-collapsed-trigger');
    const taskForm = document.getElementById('task-form');
    const formCancelBtn = document.getElementById('form-cancel-btn');
    const taskTitleInput = document.getElementById('task-title-input');
    const taskDescInput = document.getElementById('task-desc-input');
    const taskCategorySelect = document.getElementById('task-category-select');
    const taskDueDateInput = document.getElementById('task-due-date');
    const subtaskTempInput = document.getElementById('subtask-temp-input');
    const subtaskAddBtn = document.getElementById('subtask-add-btn');
    const subtasksTempList = document.getElementById('subtasks-temp-list');

    // Authentication Elements
    const authContainer = document.getElementById('auth-container');
    const authForm = document.getElementById('auth-form');
    const authEmailInput = document.getElementById('auth-email');
    const authPasswordInput = document.getElementById('auth-password');
    const authSubmitBtn = document.getElementById('auth-submit-btn');
    const authErrorMsg = document.getElementById('auth-error-msg');
    const googleSigninBtn = document.getElementById('google-signin-btn');
    
    const authFormTitle = document.getElementById('auth-form-title');
    const toggleAuthBtn = document.getElementById('toggle-auth-btn');
    const toggleAuthText = document.getElementById('toggle-auth-text');

    // Header User Elements
    const userProfileEl = document.getElementById('user-profile');
    const userDisplayNameEl = document.getElementById('user-display-name');
    const userDisplayEmailEl = document.getElementById('user-display-email');
    const userAvatarContainer = document.getElementById('user-avatar-container');
    const signoutBtn = document.getElementById('signout-btn');

    // Sign Out Confirmation Modal Elements
    const signoutModal = document.getElementById('signout-modal');
    const signoutCancelBtn = document.getElementById('signout-cancel-btn');
    const signoutConfirmBtn = document.getElementById('signout-confirm-btn');

    // --- Initial Boot ---
    init();

    function init() {
        // Set Current Date in Header
        updateHeaderDate();

        // Attach Event Listeners
        setupEventListeners();

        // Set date input min to today
        const todayStr = new Date().toISOString().split('T')[0];
        taskDueDateInput.min = todayStr;

        // Monitor Firebase Auth State
        setupAuthListener();

        // Handle Redirect Results
        handleRedirectResult();
    }

    async function handleRedirectResult() {
        try {
            const result = await getRedirectResult(auth);
            if (result) {
                console.log("Redirect sign-in successful:", result.user);
            }
        } catch (error) {
            console.error("Redirect sign-in error:", error);
            authErrorMsg.textContent = getFriendlyErrorMessage(error.code);
            authErrorMsg.classList.remove('hidden');
            
            // Re-enable and reset buttons in case they were left in loading state
            googleSigninBtn.disabled = false;
            googleSigninBtn.innerHTML = `
                <svg class="google-icon" viewBox="0 0 24 24" width="18" height="18" xmlns="http://www.w3.org/2000/svg">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                </svg>
                Continue with Google
            `;
            authSubmitBtn.disabled = false;
        }
    }

    // --- Date Formatting Helper ---
    function updateHeaderDate() {
        const options = { weekday: 'short', month: 'short', day: 'numeric' };
        const today = new Date();
        currentDayEl.textContent = today.toLocaleDateString('en-US', options);
    }

    // --- Setup Listeners ---
    function setupEventListeners() {
        // Form Collapsing & Expanding
        formCollapsedTrigger.addEventListener('click', expandForm);
        formCancelBtn.addEventListener('click', collapseForm);

        // Temp Subtask Adding
        subtaskAddBtn.addEventListener('click', addTempSubtask);
        subtaskTempInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                addTempSubtask();
            }
        });

        // Submit Task Form
        taskForm.addEventListener('submit', handleTaskSubmit);

        // Sidebar Categories Filtering
        categoryItems.forEach(item => {
            item.addEventListener('click', () => {
                categoryItems.forEach(cat => cat.classList.remove('active'));
                item.classList.add('active');
                activeCategory = item.getAttribute('data-category');
                render();
            });
        });

        // Search Input
        searchInput.addEventListener('input', (e) => {
            searchQuery = e.target.value.toLowerCase().trim();
            render();
        });

        // Status Filtering
        statusTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                statusTabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                activeStatus = tab.getAttribute('data-status');
                render();
            });
        });

        // Priority Filter
        priorityFilterEl.addEventListener('change', (e) => {
            priorityFilter = e.target.value;
            render();
        });

        // Sort Select
        sortByEl.addEventListener('change', (e) => {
            sortBy = e.target.value;
            render();
        });

        // Sort Direction Toggle
        sortDirBtn.addEventListener('click', () => {
            isSortAscending = !isSortAscending;
            if (isSortAscending) {
                sortDirBtn.classList.remove('sort-descending');
            } else {
                sortDirBtn.classList.add('sort-descending');
            }
            render();
        });

        // Toggle Authentication Mode (Sign In <-> Create Account)
        toggleAuthBtn.addEventListener('click', () => {
            if (authMode === 'signin') {
                authMode = 'signup';
                authFormTitle.textContent = 'Create Account';
                authSubmitBtn.textContent = 'Create Account';
                toggleAuthText.textContent = 'Already have an account?';
                toggleAuthBtn.textContent = 'Sign in';
            } else {
                authMode = 'signin';
                authFormTitle.textContent = 'Sign In';
                authSubmitBtn.textContent = 'Sign In';
                toggleAuthText.textContent = "Don't have an account?";
                toggleAuthBtn.textContent = 'Create account';
            }
            authEmailInput.value = '';
            authPasswordInput.value = '';
            authErrorMsg.classList.add('hidden');
        });

        // Sign In / Sign Up Form Submission
        authForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = authEmailInput.value.trim();
            const password = authPasswordInput.value;
            authErrorMsg.classList.add('hidden');
            
            // Double-submit prevention
            authSubmitBtn.disabled = true;
            const originalBtnText = authSubmitBtn.textContent;
            authSubmitBtn.textContent = authMode === 'signin' ? 'Signing In...' : 'Creating Account...';
            googleSigninBtn.disabled = true;
            
            try {
                if (authMode === 'signin') {
                    await signInWithEmailAndPassword(auth, email, password);
                } else {
                    await createUserWithEmailAndPassword(auth, email, password);
                }
            } catch (error) {
                console.error("Auth error:", error);
                authErrorMsg.textContent = getFriendlyErrorMessage(error.code);
                authErrorMsg.classList.remove('hidden');
                
                // Re-enable form fields
                authSubmitBtn.disabled = false;
                authSubmitBtn.textContent = originalBtnText;
                googleSigninBtn.disabled = false;
            }
        });

        // Google Sign-In button
        googleSigninBtn.addEventListener('click', async () => {
            authErrorMsg.classList.add('hidden');
            googleSigninBtn.disabled = true;
            authSubmitBtn.disabled = true;
            const originalGoogleText = googleSigninBtn.innerHTML;
            googleSigninBtn.textContent = 'Connecting...';
            
            try {
                await signInWithPopup(auth, googleProvider);
            } catch (error) {
                console.error("Google Auth error:", error);
                if (error.code === 'auth/popup-blocked') {
                    console.log("Popup blocked, falling back to signInWithRedirect...");
                    try {
                        await signInWithRedirect(auth, googleProvider);
                        return; // Redirection is occurring, do not re-enable buttons
                    } catch (redirectError) {
                        console.error("Google Redirect Auth error:", redirectError);
                        authErrorMsg.textContent = getFriendlyErrorMessage(redirectError.code);
                        authErrorMsg.classList.remove('hidden');
                    }
                } else {
                    authErrorMsg.textContent = getFriendlyErrorMessage(error.code);
                    authErrorMsg.classList.remove('hidden');
                }
                
                // Re-enable if redirect wasn't triggered or failed
                googleSigninBtn.disabled = false;
                googleSigninBtn.innerHTML = originalGoogleText;
                authSubmitBtn.disabled = false;
            }
        });

        // Sign Out button → show confirmation modal
        signoutBtn.addEventListener('click', () => {
            signoutModal.classList.remove('hidden');
        });

        // Confirmation modal: cancel
        signoutCancelBtn.addEventListener('click', () => {
            signoutModal.classList.add('hidden');
        });

        // Confirmation modal: dismiss on backdrop click
        signoutModal.addEventListener('click', (e) => {
            if (e.target === signoutModal) {
                signoutModal.classList.add('hidden');
            }
        });

        // Confirmation modal: dismiss on Escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !signoutModal.classList.contains('hidden')) {
                signoutModal.classList.add('hidden');
            }
        });

        // Confirmation modal: confirm sign out
        signoutConfirmBtn.addEventListener('click', async () => {
            signoutModal.classList.add('hidden');
            try {
                await signOut(auth);
            } catch (error) {
                console.error("Sign out error:", error);
            }
        });
    }

    // --- Firebase Auth State listener ---
    let unsubscribeTasks = null;

    function setupAuthListener() {
        onAuthStateChanged(auth, (user) => {
            if (user) {
                // User is authenticated
                document.body.classList.remove('auth-active');
                authContainer.classList.add('hidden');
                
                // Show User details in Header
                userProfileEl.classList.remove('hidden');
                
                const displayName = user.displayName || user.email.split('@')[0];
                userDisplayNameEl.textContent = displayName;
                userDisplayEmailEl.textContent = user.email;
                
                // Avatar Setup
                if (user.photoURL) {
                    userAvatarContainer.innerHTML = `<img src="${user.photoURL}" alt="${displayName}">`;
                } else {
                    const initials = displayName.substring(0, 2).toUpperCase();
                    userAvatarContainer.textContent = initials;
                }
                
                // Unsubscribe from previous user's tasks listener
                if (unsubscribeTasks) {
                    unsubscribeTasks();
                }
                
                // Subscribe to Firestore tasks real-time updates
                let isFirstLoad = true;
                const tasksRef = collection(db, "users", user.uid, "tasks");
                
                unsubscribeTasks = onSnapshot(tasksRef, async (snapshot) => {
                    if (snapshot.empty && isFirstLoad) {
                        isFirstLoad = false;
                        // Auto-populate with mock tasks for a rich first experience
                        try {
                            for (const task of mockTasks) {
                                await setDoc(doc(db, "users", user.uid, "tasks", task.id), task);
                            }
                        } catch (err) {
                            console.error("Error populating mock tasks:", err);
                        }
                    } else {
                        isFirstLoad = false;
                        tasks = snapshot.docs.map(doc => ({
                            id: doc.id,
                            ...doc.data()
                        }));
                        render();
                    }
                }, (error) => {
                    console.error("Firestore loading error:", error);
                });
                
            } else {
                // User is logged out
                document.body.classList.add('auth-active');
                authContainer.classList.remove('hidden');
                userProfileEl.classList.add('hidden');
                
                // Clear state
                tasks = [];
                render();
                
                if (unsubscribeTasks) {
                    unsubscribeTasks();
                    unsubscribeTasks = null;
                }
                
                // Reset Auth Form inputs and button disabled states
                authEmailInput.value = '';
                authPasswordInput.value = '';
                authErrorMsg.classList.add('hidden');
                authSubmitBtn.disabled = false;
                authSubmitBtn.textContent = authMode === 'signin' ? 'Sign In' : 'Create Account';
                googleSigninBtn.disabled = false;
                googleSigninBtn.innerHTML = `
                    <svg class="google-icon" viewBox="0 0 24 24" width="18" height="18" xmlns="http://www.w3.org/2000/svg">
                        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
                        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                    </svg>
                    Continue with Google
                `;
            }
        });
    }

    // Friendly error messaging
    function getFriendlyErrorMessage(errorCode) {
        switch(errorCode) {
            case 'auth/invalid-email':
                return 'Invalid email address format.';
            case 'auth/user-disabled':
                return 'This user account has been disabled.';
            case 'auth/user-not-found':
            case 'auth/wrong-password':
            case 'auth/invalid-credential':
                return 'Incorrect email or password.';
            case 'auth/email-already-in-use':
                return 'An account already exists with this email.';
            case 'auth/weak-password':
                return 'Password should be at least 6 characters.';
            case 'auth/popup-closed-by-user':
                return 'Sign-in popup closed before completion.';
            case 'auth/popup-blocked':
                return 'Popup was blocked by your browser. Please allow popups for this site.';
            case 'auth/unauthorized-domain':
                return 'This domain is not authorised for Google Sign-In. Add it in Firebase Console → Authentication → Settings → Authorised Domains.';
            case 'auth/cancelled-popup-request':
                return 'Only one sign-in popup can be open at a time.';
            case 'auth/network-request-failed':
                return 'Network error. Check your internet connection and try again.';
            case 'auth/too-many-requests':
                return 'Too many attempts. Please wait a moment and try again.';
            default:
                console.warn('[Auth] Unhandled error code:', errorCode);
                return `Authentication failed (${errorCode}). Please try again.`;
        }
    }

    // --- Task Form Handlers ---
    function expandForm() {
        formCollapsedTrigger.classList.add('hidden');
        taskForm.classList.remove('hidden');
        taskTitleInput.focus();
    }

    function collapseForm() {
        taskForm.classList.add('hidden');
        formCollapsedTrigger.classList.remove('hidden');
        // Reset form fields
        taskTitleInput.value = '';
        taskDescInput.value = '';
        taskCategorySelect.value = 'Work';
        document.querySelector('input[name="task-priority"][value="LOW"]').checked = true;
        taskDueDateInput.value = '';
        subtaskTempInput.value = '';
        tempSubtasks = [];
        renderTempSubtasks();
    }

    function addTempSubtask() {
        const text = subtaskTempInput.value.trim();
        if (!text) return;
        
        tempSubtasks.push({
            id: 'temp-' + Date.now() + Math.random().toString(36).substr(2, 4),
            text: text,
            completed: false
        });
        
        subtaskTempInput.value = '';
        renderTempSubtasks();
        subtaskTempInput.focus();
    }

    function removeTempSubtask(id) {
        tempSubtasks = tempSubtasks.filter(sub => sub.id !== id);
        renderTempSubtasks();
    }

    function renderTempSubtasks() {
        subtasksTempList.innerHTML = '';
        tempSubtasks.forEach(sub => {
            const li = document.createElement('li');
            li.className = 'temp-subtask-item';
            li.innerHTML = `
                <span>${escapeHTML(sub.text)}</span>
                <button type="button" data-id="${sub.id}">Delete</button>
            `;
            li.querySelector('button').addEventListener('click', () => removeTempSubtask(sub.id));
            subtasksTempList.appendChild(li);
        });
    }

    async function handleTaskSubmit(e) {
        e.preventDefault();
        
        const title = taskTitleInput.value.trim();
        if (!title) return;

        const description = taskDescInput.value.trim();
        const category = taskCategorySelect.value;
        const priority = document.querySelector('input[name="task-priority"]:checked').value;
        const dueDate = taskDueDateInput.value;

        if (!auth.currentUser) return;

        const submitBtn = taskForm.querySelector('button[type="submit"]');
        submitBtn.disabled = true;
        const originalText = submitBtn.textContent;
        submitBtn.textContent = 'Creating...';

        const taskId = 'task-' + Date.now();

        const newTask = {
            id: taskId,
            title: title,
            description: description,
            category: category,
            priority: priority,
            dueDate: dueDate || null,
            completed: false,
            dateCreated: new Date().toISOString(),
            subtasks: [...tempSubtasks]
        };

        try {
            await setDoc(doc(db, "users", auth.currentUser.uid, "tasks", taskId), newTask);
            collapseForm();
        } catch (err) {
            console.error("Error creating task in Firestore:", err);
            submitBtn.disabled = false;
            submitBtn.textContent = originalText;
        }
    }

    // --- Task Card Manipulation Handlers ---
    // Throttling database writes to prevent click spamming
    let isWritePending = false;
    async function executeWithThrottle(actionFn) {
        if (isWritePending) return;
        isWritePending = true;
        try {
            await actionFn();
        } finally {
            setTimeout(() => {
                isWritePending = false;
            }, 300);
        }
    }

    async function toggleTaskComplete(id) {
        if (!auth.currentUser) return;
        const task = tasks.find(t => t.id === id);
        if (task) {
            const newCompleted = !task.completed;
            let newSubtasks = [...task.subtasks];
            
            if (newCompleted && newSubtasks.length > 0) {
                newSubtasks.forEach(sub => sub.completed = true);
            } else if (!newCompleted && newSubtasks.length > 0) {
                newSubtasks.forEach(sub => sub.completed = false);
            }

            await executeWithThrottle(async () => {
                try {
                    await updateDoc(doc(db, "users", auth.currentUser.uid, "tasks", id), {
                        completed: newCompleted,
                        subtasks: newSubtasks
                    });
                } catch (err) {
                    console.error("Error updating task completion:", err);
                }
            });
        }
    }

    async function toggleSubtaskComplete(taskId, subtaskId) {
        if (!auth.currentUser) return;
        const task = tasks.find(t => t.id === taskId);
        if (task) {
            const subtaskIndex = task.subtasks.findIndex(s => s.id === subtaskId);
            if (subtaskIndex !== -1) {
                let newSubtasks = [...task.subtasks];
                newSubtasks[subtaskIndex] = {
                    ...newSubtasks[subtaskIndex],
                    completed: !newSubtasks[subtaskIndex].completed
                };
                
                const allSubtasksDone = newSubtasks.every(s => s.completed);
                let newCompleted = task.completed;
                if (allSubtasksDone && newSubtasks.length > 0) {
                    newCompleted = true;
                } else if (!allSubtasksDone) {
                    newCompleted = false;
                }

                await executeWithThrottle(async () => {
                    try {
                        await updateDoc(doc(db, "users", auth.currentUser.uid, "tasks", taskId), {
                            completed: newCompleted,
                            subtasks: newSubtasks
                        });
                    } catch (err) {
                        console.error("Error updating subtask completion:", err);
                    }
                });
            }
        }
    }

    function deleteTask(id, cardEl) {
        if (!auth.currentUser) return;
        cardEl.classList.add('task-fade-out');
        
        cardEl.addEventListener('animationend', async () => {
            await executeWithThrottle(async () => {
                try {
                    await deleteDoc(doc(db, "users", auth.currentUser.uid, "tasks", id));
                } catch (err) {
                    console.error("Error deleting task:", err);
                }
            });
        });
    }

    // --- Render Pipeline ---
    function render() {
        renderMetrics();
        renderCategoryCounts();
        renderTasksList();
    }

    function renderMetrics() {
        const total = tasks.length;
        const completed = tasks.filter(t => t.completed).length;
        const active = total - completed;

        const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
        metricsPercentageEl.textContent = `${percent}%`;

        const circumference = 251.2;
        const offset = circumference - (percent / 100) * circumference;
        radialBarEl.style.strokeDashoffset = offset;

        metricsFractionEl.textContent = `${completed}/${total}`;
        metricsActiveCountEl.textContent = active;
        metricsTotalCountEl.textContent = total;

        dailyProgressPctEl.textContent = `${percent}%`;
        dailyProgressFillEl.style.width = `${percent}%`;
    }

    function renderCategoryCounts() {
        const counts = {
            all: tasks.length,
            Work: 0,
            Personal: 0,
            Shopping: 0,
            Ideas: 0
        };

        tasks.forEach(t => {
            if (counts[t.category] !== undefined) {
                counts[t.category]++;
            }
        });

        countAllEl.textContent = counts.all;
        countWorkEl.textContent = counts.Work;
        countPersonalEl.textContent = counts.Personal;
        countShoppingEl.textContent = counts.Shopping;
        countIdeasEl.textContent = counts.Ideas;
    }

    function renderTasksList() {
        let filteredTasks = tasks.filter(t => {
            if (activeCategory !== 'all' && t.category !== activeCategory) {
                return false;
            }

            if (activeStatus === 'active' && t.completed) return false;
            if (activeStatus === 'completed' && !t.completed) return false;

            if (searchQuery) {
                const matchTitle = t.title.toLowerCase().includes(searchQuery);
                const matchDesc = t.description && t.description.toLowerCase().includes(searchQuery);
                if (!matchTitle && !matchDesc) return false;
            }

            if (priorityFilter !== 'all' && t.priority.toLowerCase() !== priorityFilter) {
                return false;
            }

            return true;
        });

        const priorityWeight = { 'HIGH': 3, 'MEDIUM': 2, 'LOW': 1 };
        
        filteredTasks.sort((a, b) => {
            let comparison = 0;
            
            if (sortBy === 'dateCreated') {
                comparison = new Date(a.dateCreated) - new Date(b.dateCreated);
            } else if (sortBy === 'dueDate') {
                if (!a.dueDate) return 1;
                if (!b.dueDate) return -1;
                comparison = new Date(a.dueDate) - new Date(b.dueDate);
            } else if (sortBy === 'priority') {
                comparison = priorityWeight[a.priority] - priorityWeight[b.priority];
            }

            return isSortAscending ? comparison : -comparison;
        });

        backlogCounterEl.textContent = `Showing ${filteredTasks.length} tasks`;

        if (filteredTasks.length === 0) {
            tasksListContainer.innerHTML = `
                <div class="empty-state">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="12" cy="12" r="10"/>
                        <line x1="8" y1="12" x2="16" y2="12"/>
                    </svg>
                    <p>No matching tasks found.</p>
                </div>
            `;
            return;
        }

        tasksListContainer.innerHTML = '';
        
        filteredTasks.forEach(task => {
            const card = createTaskCardDOM(task);
            tasksListContainer.appendChild(card);
        });
    }

    function createTaskCardDOM(task) {
        const card = document.createElement('article');
        card.className = `glass-card task-card task-category-${task.category} ${task.completed ? 'task-completed' : ''}`;
        card.setAttribute('data-id', task.id);

        const checkboxIcon = task.completed 
            ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10" fill="#2563eb" stroke="#2563eb"/>
                <path d="M8 12L11 15L16 9" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
               </svg>`
            : `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"/>
               </svg>`;

        const priorityLabel = task.priority.toUpperCase();

        let dateBadgeHTML = '';
        if (task.dueDate) {
            const dueDateObj = new Date(task.dueDate + 'T00:00:00');
            const options = { month: 'short', day: 'numeric' };
            const formattedDate = dueDateObj.toLocaleDateString('en-US', options);
            
            const today = new Date();
            today.setHours(0,0,0,0);
            const isOverdue = !task.completed && dueDateObj < today;
            
            dateBadgeHTML = `
                <span class="tag tag-due ${isOverdue ? 'overdue' : ''}">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="10"/>
                        <polyline points="12 6 12 12 16 14"/>
                    </svg>
                    Due: ${formattedDate}
                </span>
            `;
        }

        let subtasksProgressHTML = '';
        let subtasksListHTML = '';
        
        if (task.subtasks && task.subtasks.length > 0) {
            const totalSubs = task.subtasks.length;
            const completedSubs = task.subtasks.filter(s => s.completed).length;
            const pct = Math.round((completedSubs / totalSubs) * 100);

            subtasksProgressHTML = `
                <div class="task-subtasks-progress" title="Toggle Subtasks">
                    <span>${completedSubs}/${totalSubs} Subtasks</span>
                    <div class="task-subtasks-bar-container">
                        <div class="task-subtasks-bar-fill" style="width: ${pct}%;"></div>
                    </div>
                    <svg class="caret-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="6 9 12 15 18 9"/>
                    </svg>
                </div>
            `;

            subtasksListHTML = `
                <div class="task-subtasks-panel hidden">
                    ${task.subtasks.map(sub => {
                        const subCheckedIcon = sub.completed
                            ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2">
                                <circle cx="12" cy="12" r="10" fill="#2563eb" stroke="#2563eb"/>
                                <path d="M9 12L11 14L15 10" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
                               </svg>`
                            : `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="12" cy="12" r="10"/>
                               </svg>`;
                        
                        return `
                            <div class="subtask-item ${sub.completed ? 'completed' : ''}" data-sub-id="${sub.id}">
                                <button type="button" class="subtask-checkbox-btn ${sub.completed ? 'checked' : ''}">
                                    ${subCheckedIcon}
                                </button>
                                <span class="subtask-text">${escapeHTML(sub.text)}</span>
                            </div>
                        `;
                    }).join('')}
                </div>
            `;
        }

        let catIcon = '';
        if (task.category === 'Work') {
            catIcon = `<rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>`;
        } else if (task.category === 'Personal') {
            catIcon = `<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>`;
        } else if (task.category === 'Shopping') {
            catIcon = `<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>`;
        } else if (task.category === 'Ideas') {
            catIcon = `<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .5 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6M10 22h4"/>`;
        }

        card.innerHTML = `
            <div class="task-card-main">
                <div class="task-checkbox-container">
                    <button class="task-checkbox-btn ${task.completed ? 'checked' : ''}" title="Toggle Complete">
                        ${checkboxIcon}
                    </button>
                </div>
                <div class="task-details">
                    <div class="task-title-row">
                        <h3 class="task-title">${escapeHTML(task.title)}</h3>
                        <div class="task-actions">
                            <button class="delete-task-btn" title="Delete Task">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <polyline points="3 6 5 6 21 6"/>
                                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                                    <line x1="10" y1="11" x2="10" y2="17"/>
                                    <line x1="14" y1="11" x2="14" y2="17"/>
                                </svg>
                            </button>
                        </div>
                    </div>
                    ${task.description ? `<p class="task-desc">${escapeHTML(task.description)}</p>` : ''}
                    
                    <div class="task-tags-row">
                        <span class="tag tag-category">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                ${catIcon}
                            </svg>
                            ${task.category}
                        </span>
                        <span class="tag tag-priority-${task.priority.toLowerCase()}">${priorityLabel}</span>
                        ${dateBadgeHTML}
                        ${subtasksProgressHTML}
                    </div>
                </div>
            </div>
            ${subtasksListHTML}
        `;

        card.querySelector('.task-checkbox-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            toggleTaskComplete(task.id);
        });

        card.querySelector('.delete-task-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            deleteTask(task.id, card);
        });

        const progressWidget = card.querySelector('.task-subtasks-progress');
        if (progressWidget) {
            progressWidget.addEventListener('click', (e) => {
                e.stopPropagation();
                const panel = card.querySelector('.task-subtasks-panel');
                const isExpanded = !panel.classList.contains('hidden');
                
                if (isExpanded) {
                    panel.classList.add('hidden');
                    progressWidget.classList.remove('subtasks-expanded');
                } else {
                    panel.classList.remove('hidden');
                    progressWidget.classList.add('subtasks-expanded');
                }
            });
        }

        const subtaskCheckboxes = card.querySelectorAll('.subtask-checkbox-btn');
        subtaskCheckboxes.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const subId = btn.closest('.subtask-item').getAttribute('data-sub-id');
                toggleSubtaskComplete(task.id, subId);
            });
        });

        return card;
    }

    function escapeHTML(str) {
        if (!str) return '';
        return str.replace(/[&<>'"]/g, 
            tag => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                "'": '&#39;',
                '"': '&quot;'
            }[tag] || tag)
        );
    }
});
