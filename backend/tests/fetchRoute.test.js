jest.mock('../db', () => ({
    query: jest.fn()
}));

const pool = require('../db');
const {searchRoute, searchRoutes} = require('../controllers/searchController');
const {verifyToken} = require('../middleware/authMiddleware');

let req;
let res;

beforeEach(() => {
    req = {
        query:{},
        user:{},
        header:jest.fn()
    };

    res = {
        status:jest.fn().mockReturnThis(),
        json:jest.fn().mockReturnThis()
    };

    jest.clearAllMocks();
})

it('berhasil mencari rute langsung', async()=> {
    req.user.userid = 'user1';
    req.query = {origin: 'halte A', destination: 'halte B'};
    pool.query
        .mockResolvedValueOnce([[{category_status:'general'}]])
        .mockResolvedValueOnce([[{stop_id: 's1'}]])
        .mockResolvedValueOnce([[{stop_id: 's2'}]])
        .mockResolvedValueOnce([[{r_id: 'r1', route_name: 'rute 1', origin_stop_name: 'halte A', destination_stop_name: 'halte B', total_stops: 2, total_time: 10, trans_name: 'bus', trans_type:'brt', trans_start: 1, r_start: 1, r_end: 2}]])
        .mockResolvedValueOnce([[{stop_name: 'halte A'}]]);

    await searchRoutes(req, res);
    expect(res.status).toHaveBeenCalledWith(200);
});

it('menolak jika asal atau tujuan kosong', async()=>{
    req.user.userid = 'user1';
    req.query = {origin: 'halte A'};
    await searchRoutes(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
})

it('menolak akses jika token tidak ada', ()=>{
    req.header = jest.fn().mockReturnValue(undefined);
    const next = jest.fn();
    verifyToken(req, res, next);
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalledWith();
})

/*
it('menolak akses jika token expired', ()=>{
    req.header.mockReturnValue('token-expired')
})
*/