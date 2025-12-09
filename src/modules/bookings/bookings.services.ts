import { pool } from "../../config/db";

const createBooking = async (payload: any) => {
  const { customer_id, vehicle_id, rent_start_date, rent_end_date } = payload;

  // 🔍 1) প্রথমে database থেকে গাড়ির তথ্য নিয়ে আসি
  const vehicleResult = await pool.query(
    `SELECT vehicle_name, daily_rent_price 
     FROM vehicles WHERE id=$1`,
    [vehicle_id]
    // 👉 এখানে [vehicle_id] মানে হচ্ছে $1 এর জায়গায় vehicle_id বসবে
  );

  // ❌ যদি গাড়ির তথ্য না পাওয়া যায়
  if (vehicleResult.rows.length === 0) throw new Error("Vehicle not found");

  const vehicle = vehicleResult.rows[0];

  // 🗓️ 2) তারিখগুলোকে সুন্দর ফরম্যাটে রূপান্তর করি (YYYY-MM-DD)
  const start = new Date(rent_start_date);
  const end = new Date(rent_end_date);

  const formattedStart = start.toISOString().split("T")[0];
  const formattedEnd = end.toISOString().split("T")[0];

  // 🎯 new Date() — স্ট্রিংকে Date object বানায়
  // 🎯 toISOString() — স্ট্যান্ডার্ড Date format বানায়
  // 🎯 split("T")[0] — শুধু YYYY-MM-DD অংশ নিয়ে আসে

  // 💰 3) কতদিন ভাড়া হবে হিসাব করি
  const days = Math.ceil(
    (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)
  );

  // 🎯 getTime() → তারিখকে milliseconds এ রূপান্তর করে
  // 🎯 দুই তারিখের milliseconds এর পার্থক্য ÷ এক দিনের milliseconds = মোট দিন

  const total_price = vehicle.daily_rent_price * days;

  // 📝 4) নতুন booking টিকে ডাটাবেজে insert করি
  const bookingResult = await pool.query(
    `INSERT INTO bookings(customer_id, vehicle_id, rent_start_date, rent_end_date, total_price, status)
     VALUES($1,$2,$3,$4,$5,'active') RETURNING *`,
    [customer_id, vehicle_id, formattedStart, formattedEnd, total_price]
    // 👉 এখানে status = 'active' হার্ডকোড করা আছে
  );

  // ⚠️ 5) vehicle status update করি যাতে বোঝা যায় এটি বুকে করা হয়েছে
  await pool.query(
    "UPDATE vehicles SET availability_status='booked' WHERE id=$1",
    [vehicle_id]
  );

  // 🔄 6) রেসপন্সের সাথে vehicle এর তথ্যও যোগ করি
  const booking = bookingResult.rows[0];
  booking.vehicle = {
    vehicle_name: vehicle.vehicle_name,
    daily_rent_price: vehicle.daily_rent_price,
  };

  return booking;
};

const getAllBookingsAdmin = async () => {
  const result = await pool.query(
    `SELECT b.*, u.name as customer_name, v.vehicle_name
     FROM bookings b
     JOIN users u ON b.customer_id = u.id
     JOIN vehicles v ON b.vehicle_id = v.id`
  );

  // b, u, v → এগুলো table alias (short name)
  // b = bookings টেবিলের short নাম
  // u = users টেবিলের short নাম
  // v = vehicles টেবিলের short নাম

  // JOIN → তিনটি টেবিলকে সংযোগ করেছে:
  // bookings.customer_id  → users.id
  // bookings.vehicle_id   → vehicles.id

  // SELECT b.* → bookings এর সব কলাম
  // u.name → কাস্টমারের নাম
  // v.vehicle_name → গাড়ির নাম

  return result.rows;
};

const getAllBookingCustomer = async (customer_id: string) => {
  // SQL Query explained:
  // SELECT → bookings table এর সব column b.*
  // JOIN → vehicles table থেকে vehicle_name column
  // ON → bookings.vehicle_id = vehicles.id (যার মাধ্যমে কোন booking কোন vehicle এর)
  // WHERE → শুধুমাত্র current customer এর bookings আনবে

  const result = await pool.query(
    `SELECT b.*, v.vehicle_name 
     FROM bookings b 
     JOIN vehicles v ON b.vehicle_id = v.id 
     WHERE b.customer_id=$1`,
    [customer_id] // এখানে $1 এর মান হচ্ছে current customer_id
  );

  return result.rows; // array of booking objects with vehicle_name
};

const updateBooking = async (bookingId: string, status: string) => {
  if (status === "returned" || status === "cancelled") {
    const booking = await pool.query(
      "SELECT vehicle_id FROM bookings WHERE id=$1",
      [bookingId]
    );
    if (booking.rows.length === 0) return null;

    //Vehicle table: "booked" / "available"
    await pool.query(
      "UPDATE vehicles SET availability_status='available' WHERE id=$1",
      [booking.rows[0].vehicle_id]
    );
  }

  //Bookings table: "active" / "cancelled" / "returned"
  const result = await pool.query(
    "UPDATE bookings SET status=$1 WHERE id=$2 RETURNING *",
    [status, bookingId]
  );

  return result.rows[0] || null;
};

export const bookingServices = {
  createBooking,
  getAllBookingsAdmin,
  getAllBookingCustomer,
  updateBooking,
};
