const { searchRoutes, getStopSuggestions } = require('../controllers/searchController');
const pool = require('../db');

jest.mock('../db', () => ({
    query: jest.fn()
}));

describe('searchController', () => {
    let req, res;

    beforeEach(() => {
        req = {
            query: {},
            user: {}
        };
        res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn().mockReturnThis()
        };
        jest.clearAllMocks();
    });

    describe('searchRoutes', () => {
        it('mengembalikan status 400 jika kolom asal atau tujuan kosong', async () => {
            req.user.user_id = 'u1';
            req.query = { origin: 'Halte A' };

            await searchRoutes(req, res);

            expect(res.status).toHaveBeenCalledWith(400);
            expect(res.json).toHaveBeenCalledWith({
                message: "Asal dan tujuan wajib diisi!"
            });
        });

        it('mengembalikan status 404 jika halte asal tidak ditemukan', async () => {
            req.user.user_id = 'u1';
            req.query = { origin: 'Halte A', destination: 'Halte B' };

            pool.query
                .mockResolvedValueOnce([[]]) // profiles (defaults to Umum)
                .mockResolvedValueOnce([[]]) // origin check empty
                .mockResolvedValueOnce([[{ stop_id: 's2' }]]); // dest check found

            await searchRoutes(req, res);

            expect(res.status).toHaveBeenCalledWith(404);
            expect(res.json).toHaveBeenCalledWith({
                message: "Rute belum tersedia. Coba rute lain atau pastikan nama rute sudah benar"
            });
        });

        it('mengembalikan status 404 jika halte tujuan tidak ditemukan', async () => {
            req.user.user_id = 'u1';
            req.query = { origin: 'Halte A', destination: 'Halte B' };

            pool.query
                .mockResolvedValueOnce([[]]) // profiles
                .mockResolvedValueOnce([[{ stop_id: 's1' }]]) // origin check found
                .mockResolvedValueOnce([[]]); // dest check empty

            await searchRoutes(req, res);

            expect(res.status).toHaveBeenCalledWith(404);
            expect(res.json).toHaveBeenCalledWith({
                message: "Rute belum tersedia. Coba rute lain atau pastikan nama rute sudah benar"
            });
        });

        it('menemukan dan merekomendasikan rute untuk user kategori disabilitas', async () => {
            req.user.user_id = 'u1';
            req.query = { origin: 'Halte A', destination: 'Halte B' };

            const mockProfile = [{ category_status: 'disability' }];
            const mockDirectRoute = [{
                r_id: 'RT-001',
                route_name: 'Route Direct',
                origin_stop_name: 'Halte A',
                destination_stop_name: 'Halte B',
                total_stops: 5,
                total_time: 15,
                trans_name: 'Bus 1',
                trans_type: 'BRT',
                trans_low: 1, // low entry friendly for disability
                trans_wheel: 1,
                trans_prio: 0,
                trans_women: 0,
                r_start: 1,
                r_end: 5
            }];
            const mockPath = [
                { stop_name: 'Halte A', latitude: 1.0, longitude: 1.0, has_ramp: true, has_elevator: false }
            ];

            pool.query
                .mockResolvedValueOnce([mockProfile]) // profiles
                .mockResolvedValueOnce([[{ stop_id: 's1' }]]) // origin check
                .mockResolvedValueOnce([[{ stop_id: 's2' }]]) // dest check
                .mockResolvedValueOnce([mockDirectRoute]) // direct route query
                .mockResolvedValueOnce([mockPath]); // path query

            await searchRoutes(req, res);

            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                filter_applied: 'disability',
                data: [
                    expect.objectContaining({
                        route_type: "direct",
                        is_recommended: true,
                        legs: expect.arrayContaining([
                            expect.objectContaining({
                                route_name: 'Route Direct',
                                route_path: mockPath
                            })
                        ])
                    })
                ]
            });
        });

        it('should successfully find transit 1x routes for an elderly user', async () => {
            req.user.user_id = 'u1';
            req.query = { origin: 'Halte A', destination: 'Halte C' };

            const mockProfile = [{ category_status: 'elderly' }];
            const mockTransitRoute = [{
                r1_id: 'RT-001',
                r1_name: 'Route 1',
                t1_name: 'Bus 1',
                t1_type: 'BRT',
                t1_low: 0,
                t1_wheel: 0,
                t1_prio: 1, // priority seat for elderly
                t1_women: 0,
                origin_name: 'Halte A',
                transit_name: 'Transit Stop',
                r1_start: 1,
                r1_end: 3,
                r2_id: 'RT-002',
                r2_name: 'Route 2',
                t2_name: 'Bus 2',
                t2_type: 'BRT',
                t2_low: 0,
                t2_wheel: 0,
                t2_prio: 1, // priority seat
                t2_women: 0,
                dest_name: 'Halte C',
                r2_start: 1,
                r2_end: 4,
                leg1_time: 10,
                leg2_time: 12,
                leg1_stops: 2,
                leg2_stops: 3
            }];
            const mockPath1 = [{ stop_name: 'Halte A' }];
            const mockPath2 = [{ stop_name: 'Transit Stop' }];

            pool.query
                .mockResolvedValueOnce([mockProfile]) // profiles
                .mockResolvedValueOnce([[{ stop_id: 's1' }]]) // origin check
                .mockResolvedValueOnce([[{ stop_id: 's3' }]]) // dest check
                .mockResolvedValueOnce([[]]) // direct query empty
                .mockResolvedValueOnce([mockTransitRoute]) // transit 1x query
                .mockResolvedValueOnce([mockPath1]) // path1 query
                .mockResolvedValueOnce([mockPath2]); // path2 query

            await searchRoutes(req, res);

            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith({
                filter_applied: 'elderly',
                data: [
                    expect.objectContaining({
                        route_type: "transit",
                        is_recommended: true,
                        total_estimated_time: 22
                    })
                ]
            });
        });

        it('should successfully find transit 2x routes for a women user', async () => {
            req.user.user_id = 'u1';
            req.query = { origin: 'Halte A', destination: 'Halte D' };

            const mockProfile = [{ category_status: 'women' }];
            const mockTransit2xRoute = [{
                r1_id: 'RT-001', r1_name: 'Route 1', t1_name: 'Bus 1', t1_type: 'BRT',
                t1_low: 0, t1_wheel: 0, t1_prio: 0, t1_women: 1, // women area
                origin_name: 'Halte A', transit1_name: 'Transit Stop 1', r1_start: 1, r1_end: 3,
                r2_id: 'RT-002', r2_name: 'Route 2', t2_name: 'Bus 2', t2_type: 'BRT',
                t2_low: 0, t2_wheel: 0, t2_prio: 0, t2_women: 1,
                transit2_name: 'Transit Stop 2', r2_start: 1, r2_end: 2,
                r3_id: 'RT-003', r3_name: 'Route 3', t3_name: 'Bus 3', t3_type: 'BRT',
                t3_low: 0, t3_wheel: 0, t3_prio: 0, t3_women: 1,
                dest_name: 'Halte D', r3_start: 1, r3_end: 4,
                leg1_time: 8, leg2_time: 5, leg3_time: 12,
                leg1_stops: 2, leg2_stops: 1, leg3_stops: 3
            }];

            pool.query
                .mockResolvedValueOnce([mockProfile]) // profiles
                .mockResolvedValueOnce([[{ stop_id: 's1' }]]) // origin check
                .mockResolvedValueOnce([[{ stop_id: 's4' }]]) // dest check
                .mockResolvedValueOnce([[]]) // direct query empty
                .mockResolvedValueOnce([[]]) // transit 1x query empty
                .mockResolvedValueOnce([mockTransit2xRoute]) // transit 2x query
                .mockResolvedValueOnce([[]]) // path1 query
                .mockResolvedValueOnce([[]]) // path2 query
                .mockResolvedValueOnce([[]]); // path3 query

            await searchRoutes(req, res);

            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
                filter_applied: 'women',
                data: expect.arrayContaining([
                    expect.objectContaining({
                        is_recommended: true,
                        total_estimated_time: 25
                    })
                ])
            }));
        });

        it('menghitung tarif MRT dan LRT dengan berbagai variasi jarak dan jenis kendaraan', async () => {
            req.user.user_id = 'u1';
            req.query = { origin: 'Stasiun MRT A', destination: 'Stasiun MRT B' };

            const mockProfile = [{ category_status: 'Umum' }];
            const mockDirectRoutes = [
                {
                    r_id: 'RT-MRT-1',
                    route_name: 'MRT Lebak Bulus',
                    origin_stop_name: 'Stasiun MRT A',
                    destination_stop_name: 'Stasiun MRT B',
                    o_lat: -6.2,
                    o_lng: 106.8,
                    d_lat: -6.25,
                    d_lng: 106.85,
                    total_stops: 3,
                    total_time: 10,
                    trans_name: 'MRT Jakarta',
                    trans_type: 'MRT',
                    trans_fare_type: 'distance',
                    trans_boarding_fee: 1500,
                    trans_fare_per_km: 850,
                    trans_low: 1,
                    trans_wheel: 1,
                    trans_prio: 1,
                    trans_women: 1,
                    r_start: 1,
                    r_end: 3
                },
                {
                    r_id: 'RT-MRT-DEFAULT',
                    route_name: 'MRT Default Fare',
                    origin_stop_name: 'Stasiun MRT A',
                    destination_stop_name: 'Stasiun MRT B',
                    o_lat: -6.2,
                    o_lng: 106.8,
                    d_lat: -6.25,
                    d_lng: 106.85,
                    total_stops: 3,
                    total_time: 15,
                    trans_name: 'MRT Jakarta 2',
                    trans_type: 'MRT',
                    trans_fare_type: 'distance',
                    trans_boarding_fee: null,
                    trans_fare_per_km: null,
                    trans_low: 1,
                    trans_wheel: 1,
                    trans_prio: 1,
                    trans_women: 1,
                    r_start: 1,
                    r_end: 3
                },
                {
                    r_id: 'RT-LRT-SHORT',
                    route_name: 'LRT Jarak Dekat',
                    origin_stop_name: 'Stasiun MRT A',
                    destination_stop_name: 'Stasiun MRT B',
                    o_lat: -6.2,
                    o_lng: 106.8,
                    d_lat: -6.2001,
                    d_lng: 106.8001,
                    total_stops: 2,
                    total_time: 5,
                    trans_name: 'LRT Jabodebek',
                    trans_type: 'LRT',
                    trans_fare_type: 'distance',
                    trans_boarding_fee: 5000,
                    trans_fare_per_km: 700,
                    trans_low: 1,
                    trans_wheel: 1,
                    trans_prio: 1,
                    trans_women: 1,
                    r_start: 1,
                    r_end: 2
                },
                {
                    r_id: 'RT-LRT-LONG-DEFAULT',
                    route_name: 'LRT Jarak Jauh Default',
                    origin_stop_name: 'Stasiun MRT A',
                    destination_stop_name: 'Stasiun MRT B',
                    o_lat: -6.2,
                    o_lng: 106.8,
                    d_lat: -6.35,
                    d_lng: 106.95,
                    total_stops: 8,
                    total_time: 25,
                    trans_name: 'LRT Default',
                    trans_type: 'LRT',
                    trans_fare_type: 'distance',
                    trans_boarding_fee: null,
                    trans_fare_per_km: null,
                    trans_low: 1,
                    trans_wheel: 1,
                    trans_prio: 1,
                    trans_women: 1,
                    r_start: 1,
                    r_end: 8
                },
                {
                    r_id: 'RT-UNKNOWN',
                    route_name: 'Armada Khusus',
                    origin_stop_name: 'Stasiun MRT A',
                    destination_stop_name: 'Stasiun MRT B',
                    o_lat: -6.2,
                    o_lng: 106.8,
                    d_lat: -6.25,
                    d_lng: 106.85,
                    total_stops: 3,
                    total_time: 30,
                    trans_name: 'Kapal Ferry',
                    trans_type: 'Ferry',
                    trans_fare_type: 'distance',
                    trans_boarding_fee: 1000,
                    trans_fare_per_km: 500,
                    trans_low: 0,
                    trans_wheel: 0,
                    trans_prio: 0,
                    trans_women: 0,
                    r_start: 1,
                    r_end: 3
                }
            ];

            pool.query
                .mockResolvedValueOnce([mockProfile])
                .mockResolvedValueOnce([[{ stop_id: 's1' }]])
                .mockResolvedValueOnce([[{ stop_id: 's2' }]])
                .mockResolvedValueOnce([mockDirectRoutes])
                .mockResolvedValueOnce([[]])
                .mockResolvedValueOnce([[]])
                .mockResolvedValueOnce([[]])
                .mockResolvedValueOnce([[]])
                .mockResolvedValueOnce([[]]);

            await searchRoutes(req, res);

            expect(res.status).toHaveBeenCalledWith(200);
            const data = res.json.mock.calls[0][0].data;
            expect(data.length).toBe(5);
            // Verify MRT fare calculated
            expect(data[0].total_cost).toBeGreaterThan(0);
            // Verify best route marked
            expect(data[0].is_best).toBe(true);
        });

        it('menguji rekomendasi untuk user kategori lansia/elderly dan pengurutan rekomendasi serta biaya', async () => {
            req.user.user_id = 'u1';
            req.query = { origin: 'Halte A', destination: 'Halte B' };

            const mockProfile = [{ category_status: 'lansia' }];
            const mockDirectRoutes = [
                {
                    r_id: 'RT-NO-PRIO',
                    route_name: 'Bus Non-Prioritas',
                    origin_stop_name: 'Halte A',
                    destination_stop_name: 'Halte B',
                    o_lat: -6.2,
                    o_lng: 106.8,
                    d_lat: -6.21,
                    d_lng: 106.81,
                    total_stops: 3,
                    total_time: 10,
                    trans_name: 'Bus A',
                    trans_type: 'BRT',
                    trans_fare_type: 'flat',
                    trans_base_fare: 3500,
                    trans_low: 0,
                    trans_wheel: 0,
                    trans_prio: 0,
                    trans_women: 0,
                    r_start: 1,
                    r_end: 3
                },
                {
                    r_id: 'RT-WITH-PRIO-CHEAP',
                    route_name: 'Bus Prioritas Murah',
                    origin_stop_name: 'Halte A',
                    destination_stop_name: 'Halte B',
                    o_lat: -6.2,
                    o_lng: 106.8,
                    d_lat: -6.21,
                    d_lng: 106.81,
                    total_stops: 3,
                    total_time: 12,
                    trans_name: 'Bus B',
                    trans_type: 'BRT',
                    trans_fare_type: 'flat',
                    trans_base_fare: 2000,
                    trans_low: 0,
                    trans_wheel: 0,
                    trans_prio: 1,
                    trans_women: 0,
                    r_start: 1,
                    r_end: 3
                },
                {
                    r_id: 'RT-WITH-PRIO-EXPENSIVE',
                    route_name: 'Bus Prioritas Mahal',
                    origin_stop_name: 'Halte A',
                    destination_stop_name: 'Halte B',
                    o_lat: -6.2,
                    o_lng: 106.8,
                    d_lat: -6.21,
                    d_lng: 106.81,
                    total_stops: 3,
                    total_time: 12,
                    trans_name: 'Bus C',
                    trans_type: 'BRT',
                    trans_fare_type: 'flat',
                    trans_base_fare: 5000,
                    trans_low: 0,
                    trans_wheel: 0,
                    trans_prio: 1,
                    trans_women: 0,
                    r_start: 1,
                    r_end: 3
                }
            ];

            pool.query
                .mockResolvedValueOnce([mockProfile])
                .mockResolvedValueOnce([[{ stop_id: 's1' }]])
                .mockResolvedValueOnce([[{ stop_id: 's2' }]])
                .mockResolvedValueOnce([mockDirectRoutes])
                .mockResolvedValueOnce([[]])
                .mockResolvedValueOnce([[]])
                .mockResolvedValueOnce([[]]);

            await searchRoutes(req, res);

            expect(res.status).toHaveBeenCalledWith(200);
            const data = res.json.mock.calls[0][0].data;
            // The two recommended routes come first before non-recommended
            expect(data[0].is_recommended).toBe(true);
            expect(data[1].is_recommended).toBe(true);
            expect(data[2].is_recommended).toBe(false);
            // Between the two recommended with equal total_time 12, cheaper one comes first
            expect(data[0].legs[0].route_name).toBe('Bus Prioritas Murah');
            expect(data[1].legs[0].route_name).toBe('Bus Prioritas Mahal');
            expect(data[2].legs[0].route_name).toBe('Bus Non-Prioritas');
        });

        it('should return 404 if no routes are found at all', async () => {
            req.user.user_id = 'u1';
            req.query = { origin: 'Halte A', destination: 'Halte D' };

            pool.query
                .mockResolvedValueOnce([[]]) // profile defaults to Umum
                .mockResolvedValueOnce([[{ stop_id: 's1' }]]) // origin check
                .mockResolvedValueOnce([[{ stop_id: 's4' }]]) // dest check
                .mockResolvedValueOnce([[]]) // direct query empty
                .mockResolvedValueOnce([[]]) // transit 1x query empty
                .mockResolvedValueOnce([[]]); // transit 2x query empty

            await searchRoutes(req, res);

            expect(res.status).toHaveBeenCalledWith(404);
            expect(res.json).toHaveBeenCalledWith({
                message: "Rute belum tersedia. Coba rute lain atau pastikan nama rute sudah benar"
            });
        });

        it('should handle database error and return 500', async () => {
            req.user.user_id = 'u1';
            req.query = { origin: 'Halte A', destination: 'Halte D' };

            pool.query.mockRejectedValueOnce(new Error('DB connection lost'));

            await searchRoutes(req, res);

            expect(res.status).toHaveBeenCalledWith(500);
            expect(res.json).toHaveBeenCalledWith({
                message: "Terjadi kesalahan pada server saat mencari rute."
            });
        });

        it('streams real-time search progress and 404 error when stream=true and no route exists', async () => {
            req.user.user_id = 'u1';
            req.query = { origin: 'Halte A', destination: 'Halte D', stream: 'true' };
            res.setHeader = jest.fn();
            res.flushHeaders = jest.fn();
            res.write = jest.fn();
            res.end = jest.fn();

            pool.query
                .mockResolvedValueOnce([[]])
                .mockResolvedValueOnce([[{ stop_id: 's1' }]])
                .mockResolvedValueOnce([[{ stop_id: 's4' }]])
                .mockResolvedValueOnce([[]]) // direct empty
                .mockResolvedValueOnce([[]]) // transit 1x empty
                .mockResolvedValueOnce([[]]); // transit 2x empty

            await searchRoutes(req, res);

            expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/x-ndjson; charset=utf-8');
            const events = res.write.mock.calls.map(([chunk]) => JSON.parse(chunk.trim()));
            expect(events.map(e => e.message)).toEqual([
                'Memeriksa halte asal dan tujuan...',
                'Mencari rute langsung...',
                'Rute Langsung tidak ditemukan. Melanjutkan ke pencarian Transit 1x...',
                'Rute Transit 1x tidak ditemukan. Mencoba rute Transit 2x...',
                'Rute belum tersedia. Coba rute lain atau pastikan nama rute sudah benar'
            ]);
            expect(events[events.length - 1]).toEqual({
                type: 'error',
                status: 404,
                message: 'Rute belum tersedia. Coba rute lain atau pastikan nama rute sudah benar'
            });
            expect(res.end).toHaveBeenCalled();
        });

        it('streams progress and 200 result when stream=true and direct route found', async () => {
            req.user.user_id = 'u1';
            req.query = { origin: 'Halte A', destination: 'Halte B', stream: 'true' };
            res.setHeader = jest.fn();
            res.write = jest.fn();
            res.end = jest.fn();

            const mockDirectRoute = [{
                r_id: 'RT-001',
                route_name: 'Route Direct',
                origin_stop_name: 'Halte A',
                destination_stop_name: 'Halte B',
                total_stops: 3,
                total_time: 10,
                trans_name: 'Bus 1',
                trans_type: 'Bus',
                trans_fare_type: 'flat',
                trans_base_fare: 3500,
                trans_low: 1,
                trans_wheel: 1,
                trans_prio: 1,
                trans_women: 0,
                r_start: 1,
                r_end: 3
            }];

            pool.query
                .mockResolvedValueOnce([[{ category_status: 'Umum' }]])
                .mockResolvedValueOnce([[{ stop_id: 's1' }]])
                .mockResolvedValueOnce([[{ stop_id: 's2' }]])
                .mockResolvedValueOnce([mockDirectRoute])
                .mockResolvedValueOnce([[]]);

            await searchRoutes(req, res);

            const events = res.write.mock.calls.map(([chunk]) => JSON.parse(chunk.trim()));
            expect(events[events.length - 1]).toEqual(expect.objectContaining({
                type: 'result',
                status: 200,
                filter_applied: 'Umum'
            }));
            expect(res.end).toHaveBeenCalled();
        });
    });

    describe('getStopSuggestions', () => {
        it('should return empty array if keyword is missing', async () => {
            req.query = {};

            await getStopSuggestions(req, res);

            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith([]);
        });

        it('should return empty array if keyword is less than 2 characters', async () => {
            req.query = { keyword: 'a' };

            await getStopSuggestions(req, res);

            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith([]);
        });

        it('should successfully get stop suggestions', async () => {
            req.query = { keyword: 'Halte' };
            const mockStops = [
                { stop_id: 's1', name: 'Halte A' },
                { stop_id: 's2', name: 'Halte B' }
            ];

            pool.query.mockResolvedValueOnce([mockStops]);

            await getStopSuggestions(req, res);

            expect(pool.query).toHaveBeenCalledWith(
                expect.stringMatching(/SELECT\s+stop_id,\s+name\s+FROM\s+stops\s+WHERE\s+name\s+LIKE\s+\?\s+LIMIT\s+5/i),
                ['%Halte%']
            );
            expect(res.status).toHaveBeenCalledWith(200);
            expect(res.json).toHaveBeenCalledWith(mockStops);
        });

        it('should return 500 if database query fails during suggestions fetching', async () => {
            req.query = { keyword: 'Halte' };
            pool.query.mockRejectedValueOnce(new Error('DB Query Error'));

            await getStopSuggestions(req, res);

            expect(res.status).toHaveBeenCalledWith(500);
            expect(res.json).toHaveBeenCalledWith({
                message: "Gagal mengambil saran halte."
            });
        });
    });
});
