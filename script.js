let selectedBusId = null;
let selectedBusName = "";
let journeyDate = "";
let selectedSeats = [];
let totalSeatsForSelectedBus = 12;

const API_URL = "http://localhost:5000";

// ==================================
// 1. SAFE API RESPONSE READER
// ==================================

async function readApiResponse(response) {
    const responseText = await response.text();

    if (!responseText) {
        throw new Error(
            `Server returned an empty response. HTTP ${response.status}`
        );
    }

    let data;

    try {
        data = JSON.parse(responseText);
    } catch (error) {
        console.error("Invalid server response:", responseText);

        throw new Error(
            `Server returned invalid data. HTTP ${response.status}`
        );
    }

    if (!response.ok) {
        const apiError = new Error(
            data.message || data.error || "Request failed"
        );

        apiError.status = response.status;
        throw apiError;
    }

    return data;
}

// ==================================
// 2. LOCAL DATE HELPER
// ==================================

function getLocalDate() {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

// ==================================
// 3. HTML TEXT SAFETY
// ==================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

// ==================================
// 4. SEARCH BUSES
// ==================================

async function searchBuses() {
    const from = document.getElementById("from").value.trim();
    const to = document.getElementById("to").value.trim();
    const date = document.getElementById("date").value;

    const results = document.getElementById("results");

    if (!from || !to || !date) {
        alert("Please fill all the details!");
        return;
    }

    if (from.toLowerCase() === to.toLowerCase()) {
        alert("From and To locations cannot be the same!");
        return;
    }

    if (date < getLocalDate()) {
        alert("Please select today or a future date!");
        return;
    }

    journeyDate = date;

    selectedBusId = null;
    selectedBusName = "";
    selectedSeats = [];

    results.innerHTML = "<p>Searching for buses...</p>";

    try {
        const response = await fetch(
            `${API_URL}/search?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
        );

        const buses = await readApiResponse(response);

        if (!Array.isArray(buses)) {
            throw new Error("Invalid response received from server.");
        }

        let output = "<h2>Available Buses</h2>";

        if (buses.length === 0) {
            output += "<p>No buses found for this route.</p>";
        } else {
            buses.forEach(bus => {
                const busId = Number(bus.id ?? bus.bus_id);

                const busName = bus.name ?? bus.bus_name ?? "Bus";
                const busType = bus.bus_type ?? "Bus";

                const fromCity = bus.from_city ?? bus.source ?? "N/A";
                const toCity = bus.to_city ?? bus.destination ?? "N/A";

                const departure = bus.departure ?? "N/A";
                const arrival = bus.arrival ?? "N/A";

                const price = Number(bus.price ?? 0);
                const seats = Number(bus.total_seats ?? 12);

                if (!Number.isInteger(busId) || busId <= 0) {
                    console.error("Invalid bus:", bus);
                    return;
                }

                output += `
                    <div class="bus-card">
                        <h3>${escapeHTML(busName)}</h3>

                        <p><strong>Bus Type:</strong>
                            ${escapeHTML(busType)}
                        </p>

                        <p><strong>From:</strong>
                            ${escapeHTML(fromCity)}
                        </p>

                        <p><strong>To:</strong>
                            ${escapeHTML(toCity)}
                        </p>

                        <p><strong>Departure:</strong>
                            ${escapeHTML(departure)}
                        </p>

                        <p><strong>Arrival:</strong>
                            ${escapeHTML(arrival)}
                        </p>

                        <h3>Price: ₹${price.toFixed(2)}</h3>

                        <button
                            type="button"
                            onclick="bookBus(${busId}, this, ${seats})">
                            Book Now
                        </button>
                    </div>
                `;
            });
        }

        results.innerHTML = output;

    } catch (error) {
        console.error("BUS SEARCH ERROR:", error);

        results.innerHTML = `
            <div class="bus-card">
                <h3>Bus Search Failed</h3>
                <p>${escapeHTML(error.message)}</p>
                <p>Please check your backend server and database.</p>
            </div>
        `;
    }
}

// ==================================
// 5. SELECT BUS
// ==================================

function bookBus(busId, button, totalSeats = 12) {
    selectedBusId = Number(busId);

    selectedBusName = button
        .closest(".bus-card")
        .querySelector("h3").innerText;

    totalSeatsForSelectedBus = Math.max(
        1,
        Math.min(Number(totalSeats) || 12, 60)
    );

    selectedSeats = [];

    showSeatSelection();
}

// ==================================
// 6. DISPLAY SEATS
// ==================================

function showSeatSelection() {
    let seatHTML = "";

    for (let i = 1; i <= totalSeatsForSelectedBus; i++) {
        seatHTML += `
            <button
                type="button"
                class="seat ${selectedSeats.includes(i) ? "selected" : ""}"
                onclick="selectSeat(this)">
                ${i}
            </button>
        `;
    }

    document.getElementById("results").innerHTML = `
        <div class="seat-container">
            <h2>${escapeHTML(selectedBusName)}</h2>

            <h3>Select Your Seats</h3>

            <div class="seats">
                ${seatHTML}
            </div>

            <h3 id="selected">
                Selected Seats:
                ${selectedSeats.length ? selectedSeats.join(", ") : "None"}
            </h3>

            <button type="button" onclick="confirmBooking()">
                Continue
            </button>

            <button type="button" onclick="searchBuses()">
                Back to Buses
            </button>
        </div>
    `;
}

// ==================================
// 7. SELECT SEATS
// ==================================

function selectSeat(button) {
    const seat = Number(button.innerText.trim());

    if (selectedSeats.includes(seat)) {
        selectedSeats = selectedSeats.filter(number => number !== seat);
        button.classList.remove("selected");
    } else {
        selectedSeats.push(seat);
        button.classList.add("selected");
    }

    selectedSeats.sort((a, b) => a - b);

    document.getElementById("selected").innerText =
        "Selected Seats: " +
        (selectedSeats.length ? selectedSeats.join(", ") : "None");
}

// ==================================
// 8. PASSENGER DETAILS
// ==================================

function confirmBooking() {
    if (!selectedBusId) {
        alert("Please select a bus!");
        return;
    }

    if (selectedSeats.length === 0) {
        alert("Please select at least one seat!");
        return;
    }

    document.getElementById("results").innerHTML = `
        <div class="passenger-container">
            <h2>Passenger Details</h2>

            <input
                type="text"
                id="passengerName"
                placeholder="Enter Your Full Name"
                maxlength="100"
                required>

            <input
                type="number"
                id="passengerAge"
                placeholder="Enter Your Age"
                min="1"
                max="120"
                required>

            <input
                type="tel"
                id="passengerPhone"
                placeholder="Enter 10 Digit Mobile Number"
                maxlength="10"
                required>

            <h3>Bus: ${escapeHTML(selectedBusName)}</h3>

            <h3>Travel Date: ${escapeHTML(journeyDate)}</h3>

            <h3>Selected Seats: ${selectedSeats.join(", ")}</h3>

            <button type="button" onclick="completeBooking()">
                Confirm Booking
            </button>

            <button type="button" onclick="showSeatSelection()">
                Back
            </button>
        </div>
    `;
}

// ==================================
// 9. COMPLETE BOOKING
// ==================================

async function completeBooking() {
    const name = document.getElementById("passengerName").value.trim();

    const age = Number(
        document.getElementById("passengerAge").value
    );

    const phone = document.getElementById("passengerPhone").value.trim();

    if (!name || !age || !phone) {
        alert("Please fill all passenger details!");
        return;
    }

    if (age < 1 || age > 120 || !Number.isInteger(age)) {
        alert("Please enter a valid age!");
        return;
    }

    if (!/^[6-9]\d{9}$/.test(phone)) {
        alert("Enter a valid 10-digit mobile number!");
        return;
    }

    if (!selectedBusId || !journeyDate || selectedSeats.length === 0) {
        alert("Please select a bus and seats again!");
        return;
    }

    const confirmButton = document.querySelector(
        "#results button[onclick='completeBooking()']"
    );

    if (confirmButton) {
        confirmButton.disabled = true;
        confirmButton.innerText = "Processing...";
    }

    try {
        const response = await fetch(`${API_URL}/bookings`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                busId: selectedBusId,
                travelDate: journeyDate,
                seatNumbers: selectedSeats,
                fullName: name,
                age: age,
                phone: phone
            })
        });

        const data = await readApiResponse(response);

        document.getElementById("results").innerHTML = `
            <div class="passenger-container">
                <h1>Booking Successful!</h1>

                <h2>Thank You, ${escapeHTML(name)}!</h2>

                <p><strong>Bus:</strong>
                    ${escapeHTML(selectedBusName)}
                </p>

                <p><strong>Age:</strong> ${age}</p>

                <p><strong>Mobile:</strong>
                    ${escapeHTML(phone)}
                </p>

                <p><strong>Travel Date:</strong>
                    ${escapeHTML(journeyDate)}
                </p>

                <p><strong>Seats:</strong>
                    ${selectedSeats.join(", ")}
                </p>

                <h3>Booking ID:
                    ${escapeHTML(data.bookingId ?? "N/A")}
                </h3>

                <h2>Total Amount:
                    ₹${Number(data.totalAmount ?? 0).toFixed(2)}
                </h2>

                <button type="button" onclick="resetBooking()">
                    Search More Buses
                </button>
            </div>
        `;

        selectedBusId = null;
        selectedBusName = "";
        selectedSeats = [];

    } catch (error) {
        console.error("BOOKING ERROR:", error);

        if (confirmButton) {
            confirmButton.disabled = false;
            confirmButton.innerText = "Confirm Booking";
        }

        alert(error.message || "Could not save booking!");
    }
}

// ==================================
// 10. RESET BOOKING
// ==================================

function resetBooking() {
    selectedBusId = null;
    selectedBusName = "";
    selectedSeats = [];
    journeyDate = "";

    document.getElementById("results").innerHTML = "";
    document.getElementById("from").value = "";
    document.getElementById("to").value = "";
    document.getElementById("date").value = "";
}

// ==================================
// 11. VIEW BOOKING HISTORY
// ==================================

async function loadBookingHistory() {
    const phone = document.getElementById("historyPhone").value.trim();

    const history = document.getElementById("bookingHistory");

    if (!/^[6-9]\d{9}$/.test(phone)) {
        alert("Please enter a valid 10-digit mobile number!");
        return;
    }

    history.innerHTML = "<p>Loading booking history...</p>";

    try {
        const response = await fetch(
            `${API_URL}/booking-history/${encodeURIComponent(phone)}`
        );

        const bookings = await readApiResponse(response);

        if (!Array.isArray(bookings)) {
            throw new Error("Invalid booking history response.");
        }

        let output = "<h3>Your Bookings</h3>";

        if (bookings.length === 0) {
            output += "<p>No bookings found for this mobile number.</p>";
        }

        bookings.forEach(booking => {
            const bookingId = Number(
                booking.booking_id ?? booking.id
            );

            const status = String(
                booking.booking_status ?? booking.status ?? "UNKNOWN"
            ).toUpperCase();

            const passengerName =
                booking.passenger_name ?? "N/A";

            const seats = Array.isArray(booking.seats)
                ? booking.seats.join(", ")
                : booking.seat_numbers ?? "N/A";

            output += `
                <div class="bus-card">
                    <h3>${escapeHTML(booking.bus_name ?? "Bus")}</h3>

                    <p>Booking ID: ${escapeHTML(bookingId)}</p>

                    <p>Passenger: ${escapeHTML(passengerName)}</p>

                    <p>From: ${escapeHTML(booking.source ?? "N/A")}</p>

                    <p>To: ${escapeHTML(booking.destination ?? "N/A")}</p>

                    <p>Travel Date:
                        ${escapeHTML(booking.travel_date ?? "N/A")}
                    </p>

                    <p>Seats: ${escapeHTML(seats)}</p>

                    <p>Amount:
                        ₹${escapeHTML(booking.total_amount ?? "N/A")}
                    </p>

                    <h3>Status: ${escapeHTML(status)}</h3>

                    ${status === "CONFIRMED" &&
                    Number.isInteger(bookingId) &&
                    bookingId > 0
                    ? `
                            <button
                                type="button"
                                onclick="cancelBooking(${bookingId}, '${phone}')">
                                Cancel Booking
                            </button>
                        `
                    : ""
                }
                </div>
            `;
        });

        history.innerHTML = output;

    } catch (error) {
        console.error("HISTORY ERROR:", error);

        history.innerHTML = `
            <div class="bus-card">
                <h3>Could Not Load Booking History</h3>
                <p>${escapeHTML(error.message)}</p>
            </div>
        `;
    }
}

// ==================================
// 12. CANCEL BOOKING
// ==================================

async function cancelBooking(bookingId, phone) {
    const confirmCancel = confirm(
        "Are you sure you want to cancel this booking?"
    );

    if (!confirmCancel) {
        return;
    }

    try {
        const response = await fetch(
            `${API_URL}/cancel-booking/${bookingId}`,
            {
                method: "POST"
            }
        );

        const data = await readApiResponse(response);

        alert(data.message || "Booking cancelled successfully!");

        document.getElementById("historyPhone").value = phone;

        await loadBookingHistory();

    } catch (error) {
        console.error("CANCEL ERROR:", error);

        alert(error.message || "Could not cancel booking!");
    }
}