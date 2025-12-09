import { Request, Response } from "express";
import { bookingServices } from "./bookings.services";

const createBooking = async (req: Request, res: Response) => {
  try {
    // service থেকে booking তৈরি
    const booking = await bookingServices.createBooking(req.body);

    res.status(201).json({
      success: true,
      message: "Booking created successfully",
      data: booking,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

const getAllBookings = async (req: Request, res: Response) => {
  try {
    let result;

    // 🔍 1) চেক করা হচ্ছে — লগইন করা user কি Admin?
    if (req.user!.role === "admin") {
      // 🟥 Admin হলে সব booking দেখানো হবে
      result = await bookingServices.getAllBookingsAdmin();
    } else {
      // 🟩 Customer হলে শুধু তার নিজের booking দেখানো হবে
      result = await bookingServices.getAllBookingCustomer(req.user!.id);
      // 👉 req.user.id মানে token থেকে যে user ID এসেছে সেটি
    }

    // 🎯 2) সফল হলে JSON রেসপন্স পাঠানো হচ্ছে
    res.status(200).json({
      success: true,

      message:
        req.user!.role === "admin"
          ? "All bookings retrieved successfully" // Admin message
          : "Your bookings retrieved successfully", // Customer message

      data: result, // 🎯 এখানে booking এর লিস্ট ফিরে যাচ্ছে
    });
  } catch (err: any) {
    // ❌ 3) যদি কোনো error হয়
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

const updateBooking = async (req: Request, res: Response) => {
  try {
    const updatedBooking = await bookingServices.updateBooking(
      req.params.id!,
      req.body.status
    );

    if (!updatedBooking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found.",
      });
    }

    res.status(200).json({
      success: true,
      message:
        req.body.status === "cancelled"
          ? "Booking cancelled successfully"
          : "Booking marked as returned. Vehicle is now available",
      data: updatedBooking,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const bookingControllers = {
  createBooking,
  getAllBookings,
  updateBooking,
};
