document.addEventListener('DOMContentLoaded', function () {
    // Firebase configuration
    const firebaseConfig = {
        apiKey: "AIzaSyCSPp-fJOX8U34dBRuwUzd3b7seJ2EUFe4",
        authDomain: "mlawebsite.firebaseapp.com",
        databaseURL: "https://mlawebsite-default-rtdb.europe-west1.firebasedatabase.app",
        projectId: "mlawebsite",
        storageBucket: "mlawebsite.firebasestorage.app",
        messagingSenderId: "60241515297",
        appId: "1:60241515297:web:9535ff79e1c6d2e62d6460"
    };

    // Initialize Firebase
    try {
        if (!firebase.apps.length) {
            firebase.initializeApp(firebaseConfig);
            console.log("Firebase initialized successfully");
        } else {
            console.log("Firebase already initialized.");
        }
    } catch (error) {
        console.error("Firebase initialization failed:", error);
    }

    // Reference to the database and storage
    const grievanceformDB = firebase.database().ref("grievanceform");
    const appointmentformDB = firebase.database().ref("appointmentform");
    const unavailableDatesDB = firebase.database().ref("unavailableDates");
    const storage = firebase.storage();

    // List of Indian holidays and festivals for 2025 (comprehensive list)
    const holidays = [
        '2025-01-01', '2025-01-14', '2025-01-26', '2025-02-12', '2025-02-26',
        '2025-03-14', '2025-04-14', '2025-04-18', '2025-04-20', '2025-08-15',
        '2025-09-05', '2025-10-02', '2025-10-20', '2025-12-25',
    ];

    // --- Flatpickr Initialization and Real-time Updates ---
    const appointmentDateInput = document.getElementById('date');
    let flatpickrInstance = null; // Variable to hold the Flatpickr instance

    if (appointmentDateInput) {
        console.log("Appointment form date input found. Setting up Flatpickr with real-time updates.");

        // Attach a real-time listener to unavailableDatesDB
        unavailableDatesDB.on("value", (snapshot) => {
            const adminUnavailableDateStrings = [];
            snapshot.forEach(childSnapshot => {
                const dateKey = childSnapshot.key;
                if (typeof dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
                    adminUnavailableDateStrings.push(dateKey);
                } else {
                    console.warn(`Firebase unavailable date key is not in expected 'YYYY-MM-DD' format or not a string: ${dateKey}`);
                }
            });
            console.log("Admin unavailable dates fetched from Firebase (real-time):", adminUnavailableDateStrings);

            // --- CRITICAL CHANGE TO DISABLE RULES ---
            // Combine all date strings (holidays + admin unavailable)
            const allDisabledDateStringsCombined = [...holidays, ...adminUnavailableDateStrings];

            // Convert all disabled date strings to Date objects AND create an array of specific disabled dates
            // Flatpickr's `disable` option can take an array of Date objects OR a function.
            // When mixing, ensure all individual dates are proper Date objects.
            const disableRules = [
                function (date) {
                    return date.getDay() === 0; // Disable Sundays
                },
                // Pass a specific array of Date objects.
                ...allDisabledDateStringsCombined.map(dateStr => new Date(dateStr + 'T00:00:00'))
            ];
            // --- END CRITICAL CHANGE ---

            console.log("Final disable rules for Flatpickr:", disableRules);

            // Initialize Flatpickr if it's the first time, otherwise update existing instance
            if (!flatpickrInstance) {
                flatpickrInstance = flatpickr(appointmentDateInput, {
                    dateFormat: 'Y-m-d',
                    minDate: 'today',
                    disable: disableRules,
                    onDayCreate: function (dObj, dStr, fp, dayElem) {
                        // --- RE-ADDING DEBUGGING TO CONFIRM dObj TYPE ---
                        // This will flood the console, but it's essential for debugging this persistent error.
                        console.log("onDayCreate called for:", dStr);
                        console.log("Type of dObj:", typeof dObj, "Is dObj instanceof Date?", dObj instanceof Date);
                        // --- END RE-ADDED DEBUGGING ---

                        // Validate dObj before using it
                        if (!dObj || !(dObj instanceof Date)) {
                            console.error("ERROR: dObj is not a valid Date object in onDayCreate! Value:", dObj);
                            return; // Exit early to prevent TypeError
                        }

                        // Use a try-catch to specifically catch errors during formatting
                        try {
                            const dateFormatted = fp.formatDate(dObj, "Y-m-d"); // This is scripts.js:81:50
                            
                            // Apply 'holiday' class if it's Sunday, a hardcoded holiday, or an admin-marked unavailable date
                            if (dObj.getDay() === 0 || holidays.includes(dateFormatted) || adminUnavailableDateStrings.includes(dateFormatted)) {
                                dayElem.classList.add('holiday');
                            }
                        } catch (innerError) {
                            console.error("Error formatting date or during holiday check in onDayCreate:", innerError, "dObj was:", dObj);
                        }
                    },
                    onChange: function (selectedDates, dateStr, instance) {
                        instance.calendarContainer.querySelectorAll('.flatpickr-day.selected').forEach(day => {
                            day.style.backgroundColor = '#10B981';
                            day.style.color = '#FFFFFF';
                            day.style.borderColor = '#10B981';
                        });
                    }
                });
                console.log("Flatpickr initialized for the first time.");
            } else {
                // Update existing Flatpickr instance with new disable rules
                flatpickrInstance.set('disable', disableRules);
                flatpickrInstance.redraw(); // Force calendar redraw to apply changes
                console.log("Flatpickr disable rules updated in real-time.");
            }
        }, (error) => {
            // Fallback if Firebase data fetching fails (e.g., network issues, permissions)
            console.error("Error fetching admin unavailable dates from Firebase, falling back:", error);

            // Fallback disable rules: Sundays and hardcoded holidays
            const disableRulesFallback = [
                function (date) {
                    return date.getDay() === 0;
                },
                ...holidays.map(dateStr => new Date(dateStr + 'T00:00:00'))
            ];

            if (!flatpickrInstance) {
                flatpickrInstance = flatpickr(appointmentDateInput, {
                    dateFormat: 'Y-m-d',
                    minDate: 'today',
                    disable: disableRulesFallback,
                    onDayCreate: function (dObj, dStr, fp, dayElem) {
                        console.log("onDayCreate called (fallback) for:", dStr);
                        console.log("Type of dObj (fallback):", typeof dObj, "Is dObj instanceof Date (fallback)?", dObj instanceof Date);

                        if (!dObj || !(dObj instanceof Date)) {
                            console.error("ERROR: dObj is not a valid Date object in onDayCreate (fallback)! Value:", dObj);
                            return;
                        }
                        try {
                            const dateFormatted = fp.formatDate(dObj, "Y-m-d");
                            if (dObj.getDay() === 0 || holidays.includes(dateFormatted)) {
                                dayElem.classList.add('holiday');
                            }
                        } catch (innerError) {
                            console.error("Error formatting date or during holiday check in onDayCreate (fallback):", innerError, "dObj was:", dObj);
                        }
                    },
                    onChange: function (selectedDates, dateStr, instance) {
                        instance.calendarContainer.querySelectorAll('.flatpickr-day.selected').forEach(day => {
                            day.style.backgroundColor = '#10B981';
                            day.style.color = '#FFFFFF';
                            day.style.borderColor = '#10B981';
                        });
                    }
                });
                console.log("Flatpickr initialized for the first time (fallback).");
            } else {
                flatpickrInstance.set('disable', disableRulesFallback);
                flatpickrInstance.redraw();
                console.log("Flatpickr disable rules updated in real-time (fallback).");
            }
        });

        // Add custom CSS for holiday and selected date styling
        const style = document.createElement('style');
        style.innerHTML = `
            .flatpickr-day.holiday {
                background-color: #EF4444 !important;
                color: #FFFFFF !important;
                cursor: not-allowed !important;
            }
            .flatpickr-day.selected {
                background-color: #10B981 !important;
                color: #FFFFFF !important;
                border-color: #10B981 !important;
            }
        `;
        document.head.appendChild(style);
    } else {
        console.log("No appointment form date input found on this page. Skipping Flatpickr initialization.");
    }

    // --- Grievance Form Logic (no changes needed) ---
    const grievanceForm = document.getElementById("grievanceform");
    if (grievanceForm) {
        console.log("Grievance form found. Attaching event listener.");
        grievanceForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const submitButton = document.getElementById("submit-btn");
            const btnText = document.getElementById("btn-text");
            const loadingIcon = document.getElementById("loading-icon");
            const errorMsg = document.getElementById("error-msg");

            submitButton.disabled = true;
            btnText.textContent = "Submitting...";
            loadingIcon.classList.remove("hidden");
            errorMsg.classList.add("hidden");

            const name = getElementVal("name").trim();
            const email = getElementVal("email").trim();
            const phone = getElementVal("phone").trim();
            const type = getElementVal("type").trim();
            const description = getElementVal("description").trim();
            const imageInput = document.getElementById("image");

            if (!name || !email || !phone || !type || !description) {
                console.error("Validation failed: Missing required fields");
                errorMsg.textContent = "Please fill all required fields.";
                errorMsg.classList.remove("hidden");
                submitButton.disabled = false;
                btnText.textContent = "Submit Grievance";
                loadingIcon.classList.add("hidden");
                return;
            }

            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                console.error("Validation failed: Invalid email format");
                errorMsg.textContent = "Please enter a valid email address.";
                errorMsg.classList.remove("hidden");
                submitButton.disabled = false;
                btnText.textContent = "Submit Grievance";
                loadingIcon.classList.add("hidden");
                return;
            }

            if (!/^[0-9]{10}$/.test(phone)) {
                console.error("Validation failed: Invalid phone number");
                errorMsg.textContent = "Please enter a valid 10-digit phone number.";
                errorMsg.classList.remove("hidden");
                submitButton.disabled = false;
                btnText.textContent = "Submit Grievance";
                loadingIcon.classList.add("hidden");
                return;
            }

            try {
                let fileUrl = null;
                if (imageInput.files && imageInput.files[0]) {
                    const file = imageInput.files[0];
                    const maxSizeInBytes = 5 * 1024 * 1024;
                    if (file.size > maxSizeInBytes) {
                        console.error("Validation failed: File size exceeds 5MB");
                        throw new Error("File size exceeds 5MB limit.");
                    }
                    const validFileTypes = ["image/jpeg", "image/png", "image/gif", "application/pdf"];
                    if (!validFileTypes.includes(file.type)) {
                        console.error("Validation failed: Invalid file type");
                        throw new Error("Please upload a valid file (.jpg, .png, .gif, or .pdf).");
                    }
                    const fileName = `grievances/${Date.now()}_${file.name}`;
                    const storageRef = storage.ref().child(fileName);
                    console.log("Uploading file:", fileName);
                    const snapshot = await storageRef.put(file);
                    fileUrl = await snapshot.ref.getDownloadURL();
                    console.log("File uploaded, URL:", fileUrl);
                }
                console.log("Saving grievance data:", { name, email, phone, type, description, fileUrl });
                await saveMessages(name, email, phone, type, description, fileUrl);

                console.log("Grievance submitted successfully");
                alert("Grievance submitted successfully!");
                grievanceForm.reset();
                btnText.textContent = "Grievance Submitted!";
                setTimeout(() => {
                    btnText.textContent = "Submit Grievance";
                    loadingIcon.classList.add("hidden");
                    submitButton.disabled = false;
                }, 2000);
            } catch (error) {
                console.error("Error saving grievance:", error);
                let userErrorMessage = "Failed to submit grievance. Please try again.";
                if (error.message.includes("size exceeds")) {
                    userErrorMessage = "File size exceeds 5MB limit.";
                } else if (error.message.includes("valid file")) {
                    userErrorMessage = "Please upload a valid file (.jpg, .png, .gif, or .pdf).";
                } else if (error.code === "storage/unauthorized") {
                    userErrorMessage = "Permission denied. Please check your authentication.";
                } else if (error.code === "storage/canceled") {
                    userErrorMessage = "File upload was canceled. Please try again.";
                } else if (error.message.includes("CORS") || error.message.includes("network")) {
                    userErrorMessage = "Network error. Please check your internet connection and try again.";
                }
                errorMsg.textContent = userErrorMessage;
                errorMsg.classList.remove("hidden");
                btnText.textContent = "Submit Grievance";
                loadingIcon.classList.add("hidden");
                submitButton.disabled = false;
            }
        });
    } else {
        console.log("No grievance form found on this page. Skipping grievance form logic.");
    }

    // --- Appointment Submit form Logic (no changes needed) ---
    const appointmentForm = document.getElementById("appointmentform");
    if (appointmentForm) {
        console.log("Appointment form found. Attaching event listener.");
        appointmentForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const submitButton = document.getElementById("appointment-submit-btn");
            const btnText = document.getElementById("appointment-btn-text");
            const loadingIcon = document.getElementById("appointment-loading-icon");
            const errorMsg = document.getElementById("appointment-error-msg");

            submitButton.disabled = true;
            btnText.textContent = "Submitting...";
            loadingIcon.classList.remove("hidden");
            errorMsg.classList.add("hidden");

            const name = getElementVal("name").trim();
            const email = getElementVal("email").trim();
            const phone = getElementVal("phone").trim();
            const date = getElementVal("date").trim();
            const message = getElementVal("message").trim();

            if (!name || !email || !phone || !date || !message) {
                console.error("Validation failed: Missing required fields");
                errorMsg.textContent = "Please fill all required fields.";
                errorMsg.classList.remove("hidden");
                submitButton.disabled = false;
                btnText.textContent = "Submit Appointment Request";
                loadingIcon.classList.add("hidden");
                return;
            }

            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                console.error("Validation failed: Invalid email format");
                errorMsg.textContent = "Please enter a valid email address.";
                errorMsg.classList.remove("hidden");
                submitButton.disabled = false;
                btnText.textContent = "Submit Appointment Request";
                loadingIcon.classList.add("hidden");
                return;
            }

            if (!/^[0-9]{10}$/.test(phone)) {
                console.error("Validation failed: Invalid phone number");
                errorMsg.textContent = "Please enter a valid 10-digit phone number.";
                errorMsg.classList.remove("hidden");
                submitButton.disabled = false;
                btnText.textContent = "Submit Appointment Request";
                loadingIcon.classList.add("hidden");
                return;
            }

            const today = new Date().toISOString().split("T")[0];
            if (date < today) {
                console.error("Validation failed: Date cannot be in the past");
                errorMsg.textContent = "Please select a future date.";
                errorMsg.classList.remove("hidden");
                submitButton.disabled = false;
                btnText.textContent = "Submit Appointment Request";
                loadingIcon.classList.add("hidden");
                return;
            }

            try {
                console.log("Saving appointment data:", { name, email, phone, date, message });
                await saveAppointment(name, email, phone, date, message);

                console.log("Appointment submitted successfully");
                alert("Appointment request submitted successfully!");
                appointmentForm.reset();
                btnText.textContent = "Appointment Submitted!";
                setTimeout(() => {
                    btnText.textContent = "Submit Appointment Request";
                    loadingIcon.classList.add("hidden");
                    submitButton.disabled = false;
                }, 2000);
            } catch (error) {
                console.error("Error saving appointment:", error);
                let userErrorMessage = "Failed to submit appointment. Please try again.";
                if (error.code === "database/unauthorized") {
                    userErrorMessage = "Permission denied. Please check your authentication.";
                } else if (error.message.includes("network")) {
                    userErrorMessage = "Network error. Please check your internet connection and try again.";
                }
                errorMsg.textContent = userErrorMessage;
                errorMsg.classList.remove("hidden");
                btnText.textContent = "Submit Appointment Request";
                loadingIcon.classList.add("hidden");
                submitButton.disabled = false;
            }
        });
    } else {
        console.log("No appointment form found on this page. Skipping appointment form logic.");
    }

    // --- Utility functions (no changes needed) ---
    const saveMessages = (name, email, phone, type, description, fileUrl) => {
        return new Promise((resolve, reject) => {
            const newGrievanceForm = grievanceformDB.push();
            newGrievanceForm.set(
                {
                    name: name,
                    email: email,
                    phone: phone,
                    type: type,
                    description: description,
                    fileUrl: fileUrl || null,
                    timestamp: firebase.database.ServerValue.TIMESTAMP,
                    status: "pending"
                },
                (error) => {
                    if (error) {
                        console.error("Database write error:", error);
                        reject(error);
                    } else {
                        console.log("Database write successful");
                        resolve();
                    }
                }
            );
        });
    };

    const saveAppointment = (name, email, phone, date, message) => {
        return new Promise((resolve, reject) => {
            const newAppointmentForm = appointmentformDB.push();
            newAppointmentForm.set(
                {
                    name: name,
                    email: email,
                    phone: phone,
                    date: date,
                    message: message,
                    timestamp: firebase.database.ServerValue.TIMESTAMP,
                    status: "pending",
                },
                (error) => {
                    if (error) {
                        console.error("Database write error:", error);
                        reject(error);
                    } else {
                        console.log("Database write successful");
                        resolve();
                    }
                }
            );
        });
    };

    const getElementVal = (id) => {
        const element = document.getElementById(id);
        return element ? element.value : "";
    };

    function debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const targetId = this.getAttribute('href');
            const target = document.querySelector(targetId);
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            } else {
                window.location.href = targetId;
            }
        });
    });
});