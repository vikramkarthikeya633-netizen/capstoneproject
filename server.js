require("dotenv").config();

const path = require("path");
const express = require("express");
const cors = require("cors");
const pool = require("./db");

const app = express();
const PORT = process.env.PORT || 5000;

// ================= MIDDLEWARE =================

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

// ================= HOME PAGE =================

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

// ================= DATABASE HEALTH =================

app.get("/health", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT current_database() AS database,
                    current_user AS username`
        );

        res.json({
            message: "Backend connected successfully",
            database: result.rows[0].database,
            username: result.rows[0].username
        });

    } catch (error) {
        console.error("DATABASE ERROR:", error);

        res.status(500).json({
            message: "Database connection failed",
            error: error.message
        });
    }
});

// ================= BUS RESPONSE FORMAT =================

function formatBus(bus) {
    return {
        ...bus,
        name: bus.bus_name,
        from_city: bus.source,
        to_city: bus.destination
    };
}

// ================= GET ALL BUSES =================

app.get("/buses", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                id,
                bus_name,
                bus_type,
                source,
                destination,
                departure,
                arrival,
                price,
                total_seats
             FROM buses
             ORDER BY id`
        );

        res.json(result.rows.map(formatBus));

    } catch (error) {
        console.error("BUSES ERROR:", error);

        res.status(500).json({
            message: "Could not load buses",
            error: error.message
        });
    }
});

// ================= SEARCH BUSES =================

app.get("/search", async (req, res) => {
    try {
        const from = String(
            req.query.from || req.query.source || req.query.from_city || ""
        ).trim();

        const to = String(
            req.query.to || req.query.destination || req.query.to_city || ""
        ).trim();

        if (!from || !to) {
            return res.status(400).json({
                message: "Please enter source and destination"
            });
        }

        console.log("BUS SEARCH:", from, "TO", to);

        const result = await pool.query(
            `SELECT
                id,
                bus_name,
                bus_type,
                source,
                destination,
                departure,
                arrival,
                price,
                total_seats
             FROM buses
             WHERE LOWER(TRIM(source)) = LOWER(TRIM($1))
               AND LOWER(TRIM(destination)) = LOWER(TRIM($2))
             ORDER BY id`,
            [from, to]
        );

        console.log("BUSES FOUND:", result.rows.length);

        res.json(result.rows.map(formatBus));

    } catch (error) {
        console.error("BUS SEARCH ERROR:", error);

        res.status(500).json({
            message: "Could not search buses",
            error: error.message
        });
    }
});

// ================= CREATE BOOKING =================

app.post("/bookings", async (req, res) => {
    const {
        busId,
        travelDate,
        seatNumbers,
        fullName,
        age,
        phone,
        gender
    } = req.body;

    if (
        !busId ||
        !travelDate ||
        !Array.isArray(seatNumbers) ||
        seatNumbers.length === 0 ||
        !fullName ||
        age === undefined ||
        !phone
    ) {
        return res.status(400).json({
            message: "Please provide all booking details"
        });
    }

    const busIdNumber = Number(busId);
    const seats = seatNumbers.map(Number);
    const passengerName = String(fullName).trim();
    const passengerPhone = String(phone).trim();

    if (!Number.isInteger(busIdNumber) || busIdNumber <= 0) {
        return res.status(400).json({
            message: "Invalid bus ID"
        });
    }

    if (
        seats.some(seat => !Number.isInteger(seat) || seat <= 0) ||
        new Set(seats).size !== seats.length
    ) {
        return res.status(400).json({
            message: "Invalid or repeated seat numbers"
        });
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(travelDate)) {
        return res.status(400).json({
            message: "Invalid travel date"
        });
    }

    const parsedDate = new Date(`${travelDate}T00:00:00Z`);

    if (
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== travelDate
    ) {
        return res.status(400).json({
            message: "Invalid travel date"
        });
    }

    if (!passengerName || passengerName.length > 100) {
        return res.status(400).json({
            message: "Enter a valid passenger name"
        });
    }

    if (
        !Number.isInteger(Number(age)) ||
        Number(age) < 1 ||
        Number(age) > 120
    ) {
        return res.status(400).json({
            message: "Invalid age"
        });
    }

    if (!/^[6-9]\d{9}$/.test(passengerPhone)) {
        return res.status(400).json({
            message: "Enter a valid 10-digit phone number"
        });
    }

    let client;
    let transactionStarted = false;

    try {
        client = await pool.connect();

        await client.query("BEGIN");
        transactionStarted = true;

        const busResult = await client.query(
            `SELECT id, price, total_seats
             FROM buses
             WHERE id = $1
             FOR UPDATE`,
            [busIdNumber]
        );

        if (busResult.rows.length === 0) {
            throw Object.assign(new Error("Bus not found"), {
                statusCode: 404
            });
        }

        const bus = busResult.rows[0];

        if (seats.some(seat => seat > Number(bus.total_seats))) {
            throw Object.assign(new Error("Invalid seat number"), {
                statusCode: 400
            });
        }

        const seatCheck = await client.query(
            `SELECT seat_number
             FROM booking_seats
             WHERE bus_id = $1
               AND travel_date = $2::date
               AND seat_number = ANY($3::integer[])`,
            [busIdNumber, travelDate, seats]
        );

        if (seatCheck.rows.length > 0) {
            throw Object.assign(
                new Error("One or more seats are already booked"),
                { statusCode: 409 }
            );
        }

        const totalAmount = Number(bus.price) * seats.length;

        // No login is required. user_id is stored as NULL.
        const bookingResult = await client.query(
            `INSERT INTO bookings
             (user_id, bus_id, travel_date, seats, total_amount, phone, status)
             VALUES (NULL, $1, $2, $3, $4, $5, 'CONFIRMED')
             RETURNING id`,
            [
                busIdNumber,
                travelDate,
                seats,
                totalAmount,
                passengerPhone
            ]
        );

        const bookingId = bookingResult.rows[0].id;

        await client.query(
            `INSERT INTO passengers
             (booking_id, passenger_name, age, gender, phone)
             VALUES ($1, $2, $3, $4, $5)`,
            [
                bookingId,
                passengerName,
                Number(age),
                gender || null,
                passengerPhone
            ]
        );

        await client.query(
            `INSERT INTO booking_seats
             (booking_id, bus_id, travel_date, seat_number)
             SELECT $1, $2, $3::date, seat_number
             FROM unnest($4::integer[]) AS seats(seat_number)`,
            [
                bookingId,
                busIdNumber,
                travelDate,
                seats
            ]
        );

        await client.query("COMMIT");
        transactionStarted = false;

        res.status(201).json({
            message: "Booking saved successfully",
            bookingId,
            totalAmount,
            seats,
            status: "CONFIRMED"
        });

    } catch (error) {
        if (client && transactionStarted) {
            try {
                await client.query("ROLLBACK");
            } catch (rollbackError) {
                console.error("ROLLBACK ERROR:", rollbackError);
            }
        }

        console.error("BOOKING ERROR:", error);

        if (error.code === "23505") {
            return res.status(409).json({
                message: "Selected seat is already booked"
            });
        }

        res.status(error.statusCode || 500).json({
            message: error.message
        });

    } finally {
        if (client) {
            client.release();
        }
    }
});

// ================= BOOKING HISTORY =================

app.get("/booking-history/:phone", async (req, res) => {
    try {
        const phone = String(req.params.phone).trim();

        if (!/^[6-9]\d{9}$/.test(phone)) {
            return res.status(400).json({
                message: "Enter a valid 10-digit phone number"
            });
        }

        const result = await pool.query(
            `SELECT
                b.id AS booking_id,
                p.passenger_name,
                p.age,
                p.gender,
                p.phone,
                bus.bus_name,
                bus.bus_type,
                bus.source,
                bus.destination,
                bus.departure,
                bus.arrival,
                b.bus_id,
                b.travel_date,
                b.seats,
                b.total_amount,
                b.status AS booking_status,
                b.created_at
             FROM bookings b
             LEFT JOIN passengers p
                ON b.id = p.booking_id
             JOIN buses bus
                ON b.bus_id = bus.id
             WHERE b.phone = $1
             ORDER BY b.created_at DESC`,
            [phone]
        );

        const bookings = result.rows.map(booking => ({
            ...booking,
            name: booking.bus_name,
            from_city: booking.source,
            to_city: booking.destination,
            seat_numbers: booking.seats
        }));

        res.json(bookings);

    } catch (error) {
        console.error("BOOKING HISTORY ERROR:", error);

        res.status(500).json({
            message: "Could not load booking history",
            error: error.message
        });
    }
});

// ================= CANCEL BOOKING =================

app.post("/cancel-booking/:id", async (req, res) => {
    let client;
    let transactionStarted = false;

    try {
        const bookingId = Number(req.params.id);

        if (!Number.isInteger(bookingId) || bookingId <= 0) {
            return res.status(400).json({
                message: "Invalid booking ID"
            });
        }

        client = await pool.connect();

        await client.query("BEGIN");
        transactionStarted = true;

        const result = await client.query(
            `SELECT id, status
             FROM bookings
             WHERE id = $1
             FOR UPDATE`,
            [bookingId]
        );

        if (result.rows.length === 0) {
            throw Object.assign(new Error("Booking not found"), {
                statusCode: 404
            });
        }

        if (String(result.rows[0].status).toUpperCase() === "CANCELLED") {
            throw Object.assign(
                new Error("Booking is already cancelled"),
                { statusCode: 400 }
            );
        }

        await client.query(
            "DELETE FROM booking_seats WHERE booking_id = $1",
            [bookingId]
        );

        await client.query(
            `UPDATE bookings
             SET status = 'CANCELLED'
             WHERE id = $1`,
            [bookingId]
        );

        await client.query("COMMIT");
        transactionStarted = false;

        res.json({
            message: "Booking cancelled successfully",
            bookingId
        });

    } catch (error) {
        if (client && transactionStarted) {
            try {
                await client.query("ROLLBACK");
            } catch (rollbackError) {
                console.error("ROLLBACK ERROR:", rollbackError);
            }
        }

        console.error("CANCEL BOOKING ERROR:", error);

        res.status(error.statusCode || 500).json({
            message: error.message
        });

    } finally {
        if (client) {
            client.release();
        }
    }
});

// ================= START SERVER =================

app.listen(PORT, () => {
    console.log(`RedBus backend running on port ${PORT}`);
});