document.addEventListener("DOMContentLoaded", () => {
    // Firebase configuration (should be consistent across all your scripts)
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
        firebase.initializeApp(firebaseConfig);
        console.log("Firebase initialized successfully in admin.js");
    } catch (error) {
        console.error("Firebase initialization failed in admin.js:", error);
    }

    // Firebase Database references for Admin
    const grievanceformDB = firebase.database().ref("grievanceform");
    const appointmentformDB = firebase.database().ref("appointmentform");
    const unavailableDatesDB = firebase.database().ref("unavailableDates"); // Reference for admin-set unavailable dates

    // --- Global variable for current appointment ID in modals ---
    let currentAppointmentId = null;

    // --- Placeholder for Notification Logic ---
    async function sendNotificationToUser(userEmail, subject, message) {
        console.log(`Sending notification to ${userEmail}: Subject - ${subject}, Message - ${message}`);
        // TODO: Implement actual notification logic here.
        // For example, you could use a service like EmailJS, or trigger a Firebase Cloud Function.
    }

    // --- Function to load and display recent active grievances (MOVED HERE) ---
    function loadActiveGrievances() {
        // Fetch up to 5 grievances ordered by timestamp (descending)
        grievanceformDB.orderByChild("timestamp").limitToLast(5).on("value", (snapshot) => { // Order by timestamp to get latest
            const grievances = snapshot.val();
            const tableBody = document.getElementById("grievances-table");
            tableBody.innerHTML = "";

            if (grievances) {
                const activeGrievances = Object.entries(grievances)
                    .filter(([id, grievance]) => grievance.status === 'pending' || grievance.status === 'viewed')
                    .reverse() // Display latest first
                    .slice(0, 5); // Take the top 5 most recent active ones

                if (activeGrievances.length > 0) {
                    activeGrievances.forEach(([id, grievance]) => {
                        const date = grievance.timestamp ? new Date(grievance.timestamp).toLocaleDateString() : "N/A";
                        const row = `
                            <tr class="border-b">
                                <td class="py-2 px-4">${grievance.name}</td>
                                <td class="py-2 px-4">${grievance.type}</td>
                                <td class="py-2 px-4">
                                    <span class="px-2 py-1 rounded-full text-xs font-semibold
                                        ${grievance.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                                        grievance.status === 'viewed' ? 'bg-blue-100 text-blue-800' :
                                        'bg-green-100 text-green-800'}">
                                        ${grievance.status.charAt(0).toUpperCase() + grievance.status.slice(1)}
                                    </span>
                                </td>
                                <td class="py-2 px-4">${date}</td>
                                <td class="py-2 px-4">
                                    <a href="view-grievance.html?id=${id}" class="text-blue-700 hover:underline">View Details</a>
                                </td>
                            </tr>
                        `;
                        tableBody.innerHTML += row;
                    });
                } else {
                    tableBody.innerHTML = '<tr><td colspan="5" class="py-2 px-4 text-gray-600">No active grievances found.</td></tr>';
                }
            } else {
                tableBody.innerHTML = '<tr><td colspan="5" class="py-2 px-4 text-gray-600">No active grievances found.</td></tr>';
            }
        }, (error) => {
            console.error("Error fetching active grievances:", error);
            tableBody.innerHTML = '<tr><td colspan="5" class="py-2 px-4 text-red-500">Error loading grievances.</td></tr>';
        });
    }

    // --- Function to load and display recent pending appointments (MOVED HERE) ---
    function loadActiveAppointments() {
        appointmentformDB.orderByChild("status").equalTo("pending").limitToFirst(5).on("value", (snapshot) => {
            const appointments = snapshot.val();
            const tableBody = document.getElementById("appointments-table");
            tableBody.innerHTML = "";

            if (appointments) {
                const sortedAppointments = Object.entries(appointments).sort(([, a1], [, a2]) => {
                    const date1 = new Date(a1.date + ' ' + a1.time);
                    const date2 = new Date(a2.date + ' ' + a2.time);
                    return date1 - date2; // Sort ascending by date/time (oldest first)
                });

                if (sortedAppointments.length > 0) {
                    sortedAppointments.forEach(([id, appointment]) => {
                        const date = appointment.date || "N/A";
                        const time = appointment.time || "N/A";
                        const row = `
                            <tr class="border-b">
                                <td class="py-2 px-4">${appointment.name}</td>
                                <td class="py-2 px-4">${date}</td>
                                <td class="py-2 px-4">${time}</td>
                                <td class="py-2 px-4">
                                    <span class="px-2 py-1 rounded-full text-xs font-semibold bg-yellow-100 text-yellow-800">
                                        ${appointment.status.charAt(0).toUpperCase() + appointment.status.slice(1)}
                                    </span>
                                </td>
                                <td class="py-2 px-4 flex space-x-2">
                                    <button onclick="showTimeSlotModal('${id}')" class="bg-green-500 hover:bg-green-600 text-white px-3 py-1 rounded text-xs">Accept</button>
                                    <button onclick="showRejectReasonModal('${id}')" class="bg-red-500 hover:bg-red-600 text-white px-3 py-1 rounded text-xs">Reject</button>
                                </td>
                            </tr>
                        `;
                        tableBody.innerHTML += row;
                    });
                } else {
                    tableBody.innerHTML = '<tr><td colspan="5" class="py-2 px-4 text-gray-600">No pending appointments found.</td></tr>';
                }
            } else {
                tableBody.innerHTML = '<tr><td colspan="5" class="py-2 px-4 text-gray-600">No pending appointments found.</td></tr>';
            }
        }, (error) => {
            console.error("Error fetching pending appointments:", error);
            tableBody.innerHTML = '<tr><td colspan="5" class="py-2 px-4 text-red-500">Error loading appointments.</td></tr>';
        });
    }

    // --- Function to load statistics (MOVED HERE) ---
    function loadStatistics() {
        grievanceformDB.on("value", (snapshot) => { // Use 'on' for real-time updates to stats
            const grievances = snapshot.val();
            let totalGrievances = 0;
            let pendingGrievances = 0;
            let viewedGrievances = 0; // New status
            let closedGrievances = 0;

            if (grievances) {
                totalGrievances = Object.keys(grievances).length;
                Object.values(grievances).forEach(g => {
                    if (g.status === "pending") {
                        pendingGrievances++;
                    } else if (g.status === "viewed") { // New status check
                        viewedGrievances++;
                    } else if (g.status === "closed") {
                        closedGrievances++;
                    }
                });
            }
            document.getElementById("total-grievances").textContent = totalGrievances;
            document.getElementById("active-grievances").textContent = pendingGrievances + viewedGrievances; // "Active" means pending or viewed
            document.getElementById("closed-grievances").textContent = closedGrievances;
            console.log(`Grievance Stats: Total: ${totalGrievances}, Pending: ${pendingGrievances}, Viewed: ${viewedGrievances}, Closed: ${closedGrievances}`);

        }, (error) => {
            console.error("Error fetching grievances:", error);
        });

        appointmentformDB.on("value", (snapshot) => { // Use 'on' for real-time updates to stats
            const appointments = snapshot.val();
            let totalAppointments = 0;
            let pendingAppointments = 0;
            let acceptedAppointments = 0; // New status for appointments
            let rejectedAppointments = 0; // New status for appointments

            if (appointments) {
                totalAppointments = Object.keys(appointments).length;
                Object.values(appointments).forEach(a => {
                    if (a.status === "pending") {
                        pendingAppointments++;
                    } else if (a.status === "accepted") { // New status check
                        acceptedAppointments++;
                    } else if (a.status === "rejected") { // New status check
                        rejectedAppointments++;
                    }
                });
            }
            document.getElementById("total-appointments").textContent = totalAppointments;
            document.getElementById("active-appointments").textContent = pendingAppointments;
            document.getElementById("closed-appointments").textContent = acceptedAppointments + rejectedAppointments;
            console.log(`Appointment Stats: Total: ${totalAppointments}, Pending: ${pendingAppointments}, Accepted: ${acceptedAppointments}, Rejected: ${rejectedAppointments}`);

        }, (error) => {
            console.error("Error fetching appointments:", error);
        });
    }


    // --- Handle Admin Login ---
    document.getElementById("adminform")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const username = document.getElementById("username").value;
        const password = document.getElementById("password").value;
        const loginMsg = document.getElementById("login-msg");

        try {
            await firebase.auth().signInWithEmailAndPassword(username, password);
            console.log("Login successful");
            window.location.href = "dashboard.html"; // Redirect to dashboard
        } catch (error) {
            console.error("Login error:", error);
            loginMsg.classList.remove("hidden");
            loginMsg.textContent = "Invalid username or password.";
        }
    });

    // --- Logout function ---
    window.logout = async function () {
        try {
            await firebase.auth().signOut();
            console.log("Logout successful");
            window.location.href = "admin.html";
        } catch (error) {
            console.error("Logout error:", error);
            alert("Failed to log out. Please try again.");
        }
    };


    // --- Modal Functions (for Appointments) ---
    // These functions need to be globally accessible if called from onclick in HTML
    window.showTimeSlotModal = function(id) {
        currentAppointmentId = id;
        document.getElementById("time-slot-modal").style.display = "flex";
    };

    window.closeTimeSlotModal = function() {
        document.getElementById("time-slot-modal").style.display = "none";
        document.getElementById("time-slot-select").value = "";
        currentAppointmentId = null;
        // Re-load appointments to reflect changes without full page refresh
        // Ensure these are called only if relevant (i.e., on the dashboard)
        if (window.location.pathname.includes("dashboard.html")) {
            loadActiveAppointments();
            loadStatistics(); // Update stats as well
        }
    };

    window.showRejectReasonModal = function(id) {
        currentAppointmentId = id;
        document.getElementById("reject-reason-modal").style.display = "flex";
    };

    window.closeRejectReasonModal = function() {
        document.getElementById("reject-reason-modal").style.display = "none";
        document.getElementById("reject-reason").value = "";
        currentAppointmentId = null;
        // Re-load appointments to reflect changes without full page refresh
        // Ensure these are called only if relevant (i.e., on the dashboard)
        if (window.location.pathname.includes("dashboard.html")) {
            loadActiveAppointments();
            loadStatistics(); // Update stats as well
        }
    };

    // --- Handle Time Slot Confirmation (for Appointments) ---
    document.getElementById("confirm-time-slot")?.addEventListener("click", async () => {
        const selectedSlot = document.getElementById("time-slot-select").value;
        if (!selectedSlot) {
            alert("Please select a time slot.");
            return;
        }
        if (currentAppointmentId) {
            try {
                const appointmentRef = appointmentformDB.child(currentAppointmentId);
                const snapshot = await appointmentRef.once("value");
                const appointment = snapshot.val();
                if (appointment) {
                    await appointmentRef.update({
                        status: "accepted",
                        assignedTimeSlot: selectedSlot
                    });
                    // ONLY SHOW SUCCESS ALERT HERE
                    alert(`Appointment accepted successfully for ${appointment.name} at ${appointment.date} with time slot ${selectedSlot}.`);

                    // Send notification for accepted appointment
                    const userEmail = appointment.email;
                    const subject = "Your Appointment Has Been Accepted";
                    const message = `Your appointment for ${appointment.date} has been accepted and assigned to the ${selectedSlot} time slot.`;
                    sendNotificationToUser(userEmail, subject, message);

                    closeTimeSlotModal(); // This will also trigger reloads
                } else {
                    // This path is if the appointment suddenly doesn't exist (e.g., deleted by another admin)
                    alert("Failed to accept appointment: Appointment not found.");
                    console.warn(`Attempted to accept non-existent appointment ID: ${currentAppointmentId}`);
                    closeTimeSlotModal(); // Close modal if appointment disappeared
                }
            } catch (error) {
                console.error("Error accepting appointment:", error);
                // ONLY SHOW FAILURE ALERT HERE
                alert("Failed to accept appointment. Please try again.");
            }
        }
    });

    // --- Handle Rejection Confirmation (for Appointments) ---
    document.getElementById("confirm-reject")?.addEventListener("click", async () => {
        const reason = document.getElementById("reject-reason").value.trim();
        if (!reason) {
            alert("Please provide a reason for rejection.");
            return;
        }
        if (currentAppointmentId) {
            try {
                const appointmentRef = appointmentformDB.child(currentAppointmentId);
                const snapshot = await appointmentRef.once("value");
                const appointment = snapshot.val();
                if (appointment) {
                    await appointmentRef.update({
                        status: "rejected",
                        rejectionReason: reason
                    });
                    alert(`Appointment for ${appointment.name} at ${appointment.date} rejected.`);

                    // Send notification for rejected appointment
                    const userEmail = appointment.email;
                    const subject = "Your Appointment Has Been Rejected";
                    const message = `Your appointment for ${appointment.date} was rejected. Reason: ${reason}.`;
                    sendNotificationToUser(userEmail, subject, message);

                    closeRejectReasonModal(); // This will also trigger reloads
                } else {
                    alert("Failed to reject appointment: Appointment not found.");
                    console.warn(`Attempted to reject non-existent appointment ID: ${currentAppointmentId}`);
                    closeRejectReasonModal(); // Close modal if appointment disappeared
                }
            } catch (error) {
                console.error("Error rejecting appointment:", error);
                alert("Failed to reject appointment. Please try again.");
            }
        }
    });


    // Function to update grievance status (existing) - Not directly related to the appointment "failed" alert but kept for completeness
    window.updateAppointmentStatus = async function(id, newStatus) {
        // This function is now superseded for appointments by modal logic,
        // but kept for reference if you have other direct status updates.
        // For direct grievance status updates, this logic is still relevant.
        if (confirm(`Are you sure you want to mark this item as ${newStatus}?`)) {
            try {
                const itemRef = grievanceformDB.child(id); // Assuming this is for grievances
                const snapshot = await itemRef.once("value");
                const item = snapshot.val();

                if (item) {
                    await itemRef.update({ status: newStatus });
                    console.log(`Item ${id} status updated to ${newStatus}`);
                    alert(`Item marked as ${newStatus}.`);

                    const userEmail = item.email;
                    const subject = `Your item status has been updated`;
                    const message = `Your item has been marked as ${newStatus}. Please check the website for details.`;
                    sendNotificationToUser(userEmail, subject, message);
                } else {
                    console.error(`Item with ID ${id} not found.`);
                }
            } catch (error) {
                console.error(`Error updating item ${id} status to ${newStatus}:`, error);
                alert("Failed to update item status. Please try again.");
            }
        }
    };


    // --- Dashboard Logic (Only execute if on dashboard.html) ---
    if (window.location.pathname.includes("dashboard.html")) {
        // Check if user is authenticated
        firebase.auth().onAuthStateChanged((user) => {
            if (!user) { // If user is not authenticated, redirect to login
                window.location.href = "admin.html";
                return;
            }

            // --- Initialize Flatpickr for managing unavailability (Admin Dashboard) ---
            const calendarEl = document.getElementById("availability-calendar");
            if (calendarEl) {
                unavailableDatesDB.on("value", (snapshot) => {
                    const unavailableDates = Object.keys(snapshot.val() || {});

                    if (calendarEl._flatpickr) {
                        calendarEl._flatpickr.destroy();
                    }

                    const calendar = flatpickr(calendarEl, {
                        inline: true,
                        dateFormat: "Y-m-d",
                        onReady: function(selectedDates, dateStr, instance) {
                            unavailableDates.forEach(date => {
                                const dayElement = instance.calendarContainer.querySelector(`[aria-label="${new Date(date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}"]`);
                                if (dayElement) {
                                    dayElement.classList.add("unavailable");
                                }
                            });
                        },
                        onChange: async function(selectedDates, dateStr, instance) {
                            try {
                                const snapshot = await unavailableDatesDB.child(dateStr).once("value");
                                if (snapshot.exists()) {
                                    await unavailableDatesDB.child(dateStr).remove();
                                    console.log(`Unavailability removed for ${dateStr}`);
                                } else {
                                    await unavailableDatesDB.child(dateStr).set({ unavailable: true });
                                    console.log(`Unavailability added for ${dateStr}`);
                                }
                            } catch (error) {
                                console.error("Error updating unavailability:", error);
                                alert("Failed to update availability. Please try again.");
                            }
                        }
                    });
                }, (error) => {
                    console.error("Error fetching unavailable dates for admin:", error);
                    alert("Failed to load unavailable dates.");
                });
            } else {
                console.log("No availability calendar found on this page. Skipping admin Flatpickr initialization.");
            }

            // Load dashboard data if on dashboard
            if (document.getElementById("active-grievances")) {
                loadStatistics();
                loadActiveGrievances();
                loadActiveAppointments();
            }
        });
    } else if (window.location.pathname.includes("view-grievance.html")) {
        // --- Grievance Detail Page Logic ---
        firebase.auth().onAuthStateChanged(async (user) => {
            if (!user) {
                window.location.href = "admin.html";
                return;
            }

            const urlParams = new URLSearchParams(window.location.search);
            const grievanceId = urlParams.get('id');

            if (grievanceId) {
                // Initial load and real-time updates for the specific grievance
                grievanceformDB.child(grievanceId).on("value", (snapshot) => {
                    const grievance = snapshot.val();
                    if (grievance) {
                        loadGrievanceDetails(grievance);
                        renderStatusButtons(grievanceId, grievance.status, grievance.email);
                    } else {
                        document.getElementById("grievance-details-container").innerHTML = "<p class='text-red-500'>Grievance not found.</p>";
                    }
                }, (error) => {
                    console.error("Error fetching grievance details:", error);
                    document.getElementById("grievance-details-container").innerHTML = "<p class='text-red-500'>Error loading grievance details.</p>";
                });

                // Helper function to load grievance details
                function loadGrievanceDetails(grievance) {
                    document.getElementById("detail-name").textContent = grievance.name || "N/A";
                    document.getElementById("detail-email").textContent = grievance.email || "N/A";
                    document.getElementById("detail-phone").textContent = grievance.phone || "N/A";
                    document.getElementById("detail-type").textContent = grievance.type || "N/A";
                    document.getElementById("detail-description").textContent = grievance.description || "N/A";
                    document.getElementById("detail-status").textContent = grievance.status ? grievance.status.charAt(0).toUpperCase() + grievance.status.slice(1) : "N/A";
                    document.getElementById("detail-timestamp").textContent = grievance.timestamp ? new Date(grievance.timestamp).toLocaleString() : "N/A";

                    const attachmentContainer = document.getElementById("detail-attachment");
                    if (grievance.fileUrl) {
                        const fileExtension = grievance.fileUrl.split('.').pop().toLowerCase();
                        if (fileExtension === 'pdf') {
                            attachmentContainer.innerHTML = `<p class="text-gray-700">Attached File: <a href="${grievance.fileUrl}" target="_blank" class="text-blue-600 hover:underline flex items-center"><i class="fas fa-file-pdf mr-2"></i> View PDF</a></p>`;
                        } else if (['jpg', 'jpeg', 'png', 'gif'].includes(fileExtension)) {
                            attachmentContainer.innerHTML = `<p class="text-gray-700">Attached Image:</p><a href="${grievance.fileUrl}" target="_blank"><img src="${grievance.fileUrl}" alt="Grievance Attachment" class="mt-2 max-w-full h-auto rounded-lg shadow-md"></a>`;
                        } else {
                            attachmentContainer.innerHTML = `<p class="text-gray-700">Attached File: <a href="${grievance.fileUrl}" target="_blank" class="text-blue-600 hover:underline flex items-center"><i class="fas fa-paperclip mr-2"></i> Download File</a></p>`;
                        }
                        attachmentContainer.classList.remove('hidden');
                    } else {
                        attachmentContainer.innerHTML = '<p class="text-gray-500">No attachment provided.</p>';
                        attachmentContainer.classList.add('hidden');
                    }
                }

                // Helper function to render and manage grievance status buttons
                function renderStatusButtons(id, currentStatus, userEmail) {
                    const statusButtonsDiv = document.getElementById("status-update-buttons");
                    statusButtonsDiv.innerHTML = '';

                    const statuses = ['pending', 'viewed', 'closed'];

                    statuses.forEach(status => {
                        let buttonClass = 'bg-gray-200 text-gray-700';
                        let isDisabled = false;
                        let buttonText = status.charAt(0).toUpperCase() + status.slice(1);

                        if (status === currentStatus) {
                            buttonClass = 'bg-blue-500 text-white';
                            isDisabled = true;
                        } else if (currentStatus === 'closed') {
                            isDisabled = true;
                            buttonClass = 'bg-gray-400 text-gray-200 cursor-not-allowed';
                        } else if (status === 'closed') {
                            buttonClass = 'bg-green-600 hover:bg-green-700 text-white';
                        } else {
                            buttonClass = 'bg-blue-600 hover:bg-blue-700 text-white';
                        }

                        const button = document.createElement('button');
                        button.textContent = `Mark as ${buttonText}`;
                        button.className = `px-4 py-2 rounded-md transition duration-200 mr-2 ${buttonClass}`;
                        button.disabled = isDisabled;
                        button.addEventListener('click', async () => {
                            if (confirm(`Are you sure you want to change status to "${status}"?`)) {
                                try {
                                    await grievanceformDB.child(id).update({ status: status });
                                    alert(`Grievance status updated to "${status}".`);

                                    // Trigger notification for grievance status change
                                    const subject = `Your grievance status has been updated`;
                                    const message = `Your grievance has been marked as ${status}. Please check the website for details.`;
                                    sendNotificationToUser(userEmail, subject, message);
                                } catch (error) {
                                    console.error(`Error updating grievance status:`, error);
                                    alert("Failed to update grievance status. Please try again.");
                                }
                            }
                        });
                        statusButtonsDiv.appendChild(button);
                    });

                    // Automatically mark as 'viewed' if the status is 'pending' on page load
                    if (currentStatus === 'pending') {
                        grievanceformDB.child(grievanceId).update({ status: 'viewed' })
                            .then(() => {
                                console.log(`Grievance ${grievanceId} status updated to viewed.`);
                                // Notification can also be sent here for the "viewed" status
                                const subject = `Your grievance has been viewed`;
                                const message = `An administrator has viewed your grievance. Its status is now 'Viewed'.`;
                                sendNotificationToUser(userEmail, subject, message);
                            })
                            .catch(error => {
                                console.error(`Error automatically updating status to viewed:`, error);
                            });
                    }
                }
            } else {
                document.getElementById("grievance-details-container").innerHTML = "<p class='text-red-500'>No grievance ID provided.</p>";
            }
        });
    }
    else {
        console.log("Not on dashboard.html or view-grievance.html. Skipping specific page logic.");
    }
});