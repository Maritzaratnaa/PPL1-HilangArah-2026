const pool = require('../db');
const crypto = require('crypto'); 

const createReport = async (req, res) => {
    try {
        const reporterId = req.user.user_id; 
        const { category, stop_id, subs_id, description, phone_number, notes } = req.body || {};

        if (!category || typeof description !== 'string' || description.trim() === '') {
            return res.status(400).json({ message: "Kategori dan deskripsi laporan wajib diisi." });
        }

        const allowedCategories = ['Fasilitas', 'Pemandu'];
        if (!allowedCategories.includes(category)) {
            return res.status(400).json({ message: "Kategori laporan hanya boleh 'Fasilitas' atau 'Pemandu'." });
        }

        if (notes !== undefined && notes !== null) {
            if (typeof notes !== 'string') {
                return res.status(400).json({ message: "Field notes harus berupa teks (string)." });
            }
            if (notes.trim().length > 255) {
                return res.status(400).json({ message: "Field notes maksimal 255 karakter." });
            }
        }

        let reportSubscriptionId = null;

        if (category === "Pemandu") {
            if (!subs_id) {
                return res.status(400).json({
                    message: "Pilih langganan aktif dan pemandu yang ingin dilaporkan."
                });
            }

            const subscriptionQuery = `
                SELECT
                    s.subs_id,
                    s.phone_number AS user_phone,
                    s.employee_id,
                    g.full_name AS guide_name,
                    g.phone_number AS guide_phone
                FROM subs s
                LEFT JOIN guides g ON s.employee_id = g.employee_id
                WHERE s.user_id = ? AND s.status = 'Active'
                AND s.subs_id = ?
            `;
            const [subscriptionRows] = await pool.query(subscriptionQuery, [reporterId, subs_id || null]);

            if (subscriptionRows.length === 0) {
                return res.status(403).json({ 
                    message: "Kategori laporan 'Pemandu' hanya tersedia untuk pengguna yang sedang berlangganan." 
                });
            }

            const subscription = subscriptionRows[0];
            if (!subscription.employee_id || !subscription.guide_name) {
                return res.status(409).json({
                    message: "Langganan aktif Anda belum memiliki pemandu yang ditetapkan."
                });
            }

            if (!subscription.user_phone?.trim() || !subscription.guide_phone?.trim()) {
                return res.status(409).json({
                    message: "Nomor kontak pengguna dan pemandu harus tersedia sebelum laporan dikirim."
                });
            }

            reportSubscriptionId = subscription.subs_id;
        }

        const reportId = crypto.randomUUID();
        const cleanNotes = notes && notes.trim() !== '' ? notes.trim() : null;

        const query = `
            INSERT INTO reports (report_id, reporter_id, category, stop_id, subs_id, phone_number, description, notes, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending')
        `;
        
        await pool.query(query, [
            reportId, 
            reporterId, 
            category, 
            stop_id || null, 
            reportSubscriptionId,
            phone_number || null,
            description.trim(),
            cleanNotes
        ]);

        res.status(201).json({
            message: "Laporan berhasil dikirim dan menunggu antrean.",
            report_id: reportId,
            data: {
                report_id: reportId,
                reporter_id: reporterId,
                category,
                stop_id: stop_id || null,
                subs_id: reportSubscriptionId,
                phone_number: phone_number || null,
                description: description.trim(),
                notes: cleanNotes,
                status: 'Pending'
            }
        });
    } catch (error) {
        console.error("Error Create Report:", error);
        res.status(500).json({ message: "Terjadi kesalahan pada server saat mengirim laporan." });
    }
};

const updateReport = async (req, res) => {
    try {
        const { report_id } = req.params;
        const { description, notes, ...otherFields } = req.body || {};

        const forbiddenFields = Object.keys(otherFields);
        if (forbiddenFields.length > 0) {
            return res.status(400).json({
                message: `Hanya field 'description' dan 'notes' yang boleh diubah. Field tidak diizinkan: ${forbiddenFields.join(', ')}.`
            });
        }

        const [rows] = await pool.query(
            'SELECT report_id, reporter_id FROM reports WHERE report_id = ?',
            [report_id]
        );

        if (rows.length === 0) {
            return res.status(404).json({ message: "Data laporan tidak ditemukan." });
        }

        if (String(rows[0].reporter_id || '').trim() !== String(req.user.user_id || '').trim() && req.user.role !== 'Admin') {
            return res.status(403).json({ message: "Anda tidak memiliki izin untuk mengubah laporan ini." });
        }

        const fieldsToUpdate = [];
        const values = [];

        if (description !== undefined) {
            if (typeof description !== 'string' || description.trim() === '') {
                return res.status(400).json({ message: "Field description harus berupa teks dan tidak boleh kosong." });
            }
            fieldsToUpdate.push('description = ?');
            values.push(description.trim());
        }

        if (notes !== undefined) {
            if (notes !== null && typeof notes !== 'string') {
                return res.status(400).json({ message: "Field notes harus berupa teks (string)." });
            }
            if (notes !== null && notes.trim().length > 255) {
                return res.status(400).json({ message: "Field notes maksimal 255 karakter." });
            }
            fieldsToUpdate.push('notes = ?');
            values.push(notes && notes.trim() !== '' ? notes.trim() : null);
        }

        if (fieldsToUpdate.length === 0) {
            return res.status(400).json({ message: "Kirim minimal salah satu dari 'description' atau 'notes' untuk diperbarui." });
        }

        values.push(report_id);
        await pool.query(
            `UPDATE reports SET ${fieldsToUpdate.join(', ')} WHERE report_id = ?`,
            values
        );

        const [updatedRows] = await pool.query(
            `SELECT report_id, reporter_id, category, stop_id, subs_id, phone_number, description, notes, status, created_at
             FROM reports WHERE report_id = ?`,
            [report_id]
        );

        return res.status(200).json({
            message: "Data laporan berhasil diperbarui.",
            data: updatedRows[0]
        });
    } catch (error) {
        console.error("Error Update Report:", error);
        return res.status(500).json({ message: "Terjadi kesalahan pada server saat memperbarui laporan." });
    }
};

const getGuideOptions = async (req, res) => {
    try {
        const [subscriptions] = await pool.query(
            `SELECT
                s.subs_id,
                s.phone_number AS user_phone,
                s.employee_id,
                g.full_name AS guide_name,
                g.phone_number AS guide_phone
             FROM subs s
             LEFT JOIN guides g ON s.employee_id = g.employee_id
             WHERE s.user_id = ? AND s.status = 'Active'
             ORDER BY s.start_date DESC`,
            [req.user.user_id]
        );

        res.status(200).json({
            message: "Data pemandu langganan berhasil diambil.",
            has_active_subscription: subscriptions.length > 0,
            data: subscriptions
        });
    } catch (error) {
        console.error("Error Get Guide Options:", error);
        res.status(500).json({ message: "Terjadi kesalahan saat mengambil data pemandu langganan." });
    }
};

const getMyReports = async (req, res) => {
    try {
        const reporterId = req.user.user_id;
        
        const subscriptionQuery = `
            SELECT subs_id FROM subs
            WHERE user_id = ? AND status = 'Active' 
            LIMIT 1
        `;
        const [subscriptionRows] = await pool.query(subscriptionQuery, [reporterId]);
        const isPremiumUser = subscriptionRows.length > 0;

        const query = `
            SELECT 
                r.report_id,
                r.category,
                r.stop_id,
                s.name AS stop_name,
                r.subs_id,
                g.full_name AS guide_name,
                g.phone_number AS guide_phone,
                COALESCE(sub.phone_number, r.phone_number) AS user_phone,
                r.description,
                r.notes,
                r.status,
                r.resolved_by,
                r.created_at
            FROM reports r
            LEFT JOIN stops s ON r.stop_id = s.stop_id
            LEFT JOIN subs sub ON r.subs_id = sub.subs_id
            LEFT JOIN guides g ON sub.employee_id = g.employee_id
            WHERE r.reporter_id = ?
            ORDER BY r.created_at DESC
        `;
        
        const [rows] = await pool.query(query, [reporterId]);

        res.status(200).json({
            message: "Riwayat laporan berhasil diambil.",
            is_premium: isPremiumUser, 
            data: rows
        });
    } catch (error) {
        console.error("Error Get My Reports:", error);
        res.status(500).json({ message: "Terjadi kesalahan pada server saat mengambil laporan." });
    }
};

const getLocationOptions = async (req, res) => {
    try {
        const [stops] = await pool.query(
            `SELECT stop_id AS id, name, address AS detail, latitude, longitude, 'stop' AS type
             FROM stops
             WHERE is_active = 1
             ORDER BY name ASC`
        );

        const [trans] = await pool.query(
            `SELECT trans_id AS id, name, type AS detail, 'trans' AS type
             FROM trans
             WHERE is_active = 1
             ORDER BY name ASC`
        );

        const [routes] = await pool.query(
            `SELECT 
                TRIM(r.route_id) AS id,
                r.route_name AS name,
                t.name AS trans_name,
                t.type AS trans_type
             FROM routes r
             LEFT JOIN trans t ON TRIM(r.trans_id) = TRIM(t.trans_id)
             WHERE r.is_active = 1
             ORDER BY t.name ASC, r.route_name ASC`
        );

        const [routeStops] = await pool.query(
            `SELECT 
                TRIM(rs.route_id) AS route_id,
                TRIM(rs.stop_id) AS stop_id,
                s.name AS stop_name,
                s.address AS stop_detail,
                s.latitude,
                s.longitude,
                rs.stop_order
             FROM route_stops rs
             JOIN stops s ON rs.stop_id = s.stop_id
             WHERE s.is_active = 1
             ORDER BY rs.route_id, rs.stop_order ASC`
        );

        res.status(200).json({
            message: "Daftar lokasi berhasil diambil.",
            data: {
                stops,
                trans,
                routes,
                routeStops
            }
        });
    } catch (error) {
        console.error("Error Get Location Options:", error);
        res.status(500).json({ message: "Terjadi kesalahan saat mengambil daftar lokasi." });
    }
};

module.exports = {
    createReport,
    updateReport,
    getGuideOptions,
    getMyReports,
    getLocationOptions,
};