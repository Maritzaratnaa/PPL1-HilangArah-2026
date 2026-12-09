const pool = require('../db');
const { report } = require('../routes/authRoutes');

const getAllReportsBackup = async (req, res) => {
    try {
        const query =
            `SELECT 
                r.report_id, 
                p.full_name AS reporter_name, 
                COALESCE(sub.phone_number, r.phone_number, p.phone_number) AS user_phone,
                r.category, 
                g.full_name AS guide_name,
                g.phone_number AS guide_phone,
                s.name AS stop_name, 
                r.subs_id,
                r.description, 
                r.status, 
                r.created_at, 
                r.resolved_by
            FROM reports r
            LEFT JOIN profiles p ON r.reporter_id = p.user_id
            LEFT JOIN stops s ON r.stop_id = s.stop_id
            LEFT JOIN subs sub ON r.subs_id = sub.subs_id
            LEFT JOIN guides g ON sub.employee_id = g.employee_id
            ORDER BY r.created_at DESC`;
        const [reports] = await pool.execute(query);

            res.status(200).json({
            message: "Berhasil mengambil semua laporan.",
            data: reports
        });
    }
    catch (error) {
        res.status(500).json({message: "Gagal mengambil data laporan", error: error.message});
    }
};

const getAllReports = async (req, res) => {
    try {
        const {q, urut = 'terbaru', page = '1', limit = '10'} = req.query;
        const parsedPage = Number(page);
        const parsedLimit = Number(limit);
        const allowedSort = {
            terbaru: 'r.created_at DESC',
            nama: 'p.full_name ASC'
        };

        if (String(page).trim() === '' || !Number.isInteger(parsedPage) || parsedPage < 1) {
            return res.status(400).json({message: "Parameter 'page' harus bilangan bulat minimal 1."});
        }
        if (String(limit).trim() === '' || !Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 50) {
            return res.status(400).json({message: "Parameter 'limit' harus bilangan bulat antara 1 sampai 50."});
        }
        if (!allowedSort[urut]) {
            return res.status(400).json({message: "Parameter 'urut' tidak diterima"});
        }
        
        let countQuery =
            `SELECT COUNT(*) AS total
             FROM reports r
             LEFT JOIN profiles p ON r.reporter_id = p.user_id
             LEFT JOIN stops s ON r.stop_id = s.stop_id
             LEFT JOIN subs sub ON r.subs_id = sub.subs_id
             LEFT JOIN guides g ON sub.employee_id = g.employee_id
             WHERE 1=1`;
        
        let dataQuery =
            `SELECT 
                r.report_id, 
                p.full_name AS reporter_name, 
                COALESCE(sub.phone_number, r.phone_number, p.phone_number) AS user_phone,
                r.category, 
                g.full_name AS guide_name,
                g.phone_number AS guide_phone,
                s.name AS stop_name, 
                r.subs_id,
                r.description, 
                r.status, 
                r.created_at, 
                r.resolved_by
            FROM reports r
            LEFT JOIN profiles p ON r.reporter_id = p.user_id
            LEFT JOIN stops s ON r.stop_id = s.stop_id
            LEFT JOIN subs sub ON r.subs_id = sub.subs_id
            LEFT JOIN guides g ON sub.employee_id = g.employee_id
            WHERE 1=1`;
        
        queryParams = [];

        if (q !== undefined && String(q).trim() !== '') {
            const keyword = `%${String(q).trim()}%`;
            countQuery += ` AND (r.description LIKE ? OR p.full_name LIKE ? OR g.full_name LIKE ? OR s.name LIKE ?)`;
            dataQuery += ` AND (r.description LIKE ? OR p.full_name LIKE ? OR g.full_name LIKE ? OR s.name LIKE ?)`;
            queryParams.push(keyword, keyword, keyword, keyword);
        }

        const [countRows] = await pool.query(countQuery, queryParams);
        const totalData = countRows[0].total;
        const offset = (parsedPage - 1) * parsedLimit;
        const totalPages = Math.ceil(totalData / parsedLimit);

        dataQuery += ` ORDER BY ${allowedSort[urut]} LIMIT ? OFFSET ?`;
        queryParams.push(parsedLimit, offset);

        const [reports] = await pool.execute(dataQuery, queryParams);

        res.status(200).json({
            message: "Berhasil mengambil semua laporan.",
            pagination: {
                page: parsedPage,
                limit: parsedLimit,
                total_data: totalData,
                total_pages: totalPages,
                has_next: parsedPage < totalPages,
                has_prev: parsedPage > 1
            },
            data: reports
        });
    }
    catch (error) {
        res.status(500).json({message: "Gagal mengambil data laporan", error: error.message});
    }
};

const updateReportStatus = async (req, res) => {
    const {report_id, status} = req.body;
    const admin_id = req.user.user_id;

    if (!report_id || !status) {
        return res.status(400).json({message: "ID Laporan dan Status harus diisi!"});
    }

    const validStatus = ['Pending', 'Processed', 'Resolved'];
    if (!validStatus.includes(status)) {
        return res.status(400).json({
            message: "Status tidak valid! Gunakan: Pending, Proccessed atau Resolved."
        });
    }

    try {
        let query = `UPDATE reports SET status = ? WHERE report_id = ?`;
        let params = [status, report_id];
    
        if (status === 'Resolved') {
            query = 'UPDATE reports SET status = ?, resolved_by = ? WHERE report_id = ?';
            params = [status, admin_id, report_id];
        }
    
        const [result] = await pool.execute(query, params);

        if (result.affectedRows === 0) {
            return res.status(404).json({message: "Laporan tidak ditemukan."});
        }

        res.status(200).json({message: "Status laporan berhasil diperbarui!"});
    }
    catch (error) {
        res.status(500).json({message: "Gagal memperbarui status", error: error.message});
    }
};

const deleteReport = async (req, res) => {
    try {
        const {id} = req.params;

        const query = `DELETE FROM reports WHERE report_id = ?`;
        const [result] = await pool.query(query, [id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({message: "Laporan tidak ditemukan atau sudah dihapus."});
        }
        res.status(200).json({message: "Laporan berhasil dihapus secara permanen!"});
    }
    catch (error) {
        console.error("Error Delete Report: ", error);
        res.status(500).json({message: "Gagal menghapus laporan dari database."});
    }
};

module.exports = {
    getAllReports,
    updateReportStatus,
    deleteReport
};