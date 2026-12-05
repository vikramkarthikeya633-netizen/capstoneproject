const pool = require("./db");

async function testDatabase() {
    try {
        const result = await pool.query("SELECT NOW()");

        console.log("SUCCESS! Supabase database connected.");
        console.log("Database time:", result.rows[0].now);

    } catch (error) {
        console.error("DATABASE CONNECTION ERROR:", error.message);
    } finally {
        await pool.end();
    }
}

testDatabase();