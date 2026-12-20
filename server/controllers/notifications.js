const Notification = require("../models/Notification");

const createNotification = async ({
  type,
  title,
  message,
  eventKey
}) => {
  if (!type || !title || !message || !eventKey) return null;

  try {
    return await Notification.findOneAndUpdate(
      { eventKey },
      {
        $setOnInsert: {
          type,
          title,
          message,
          eventKey,
          read: false
        }
      },
      { upsert: true, new: true }
    );
  } catch (error) {
    console.error("Notification creation failed:", error.message);
    return null;
  }
};

const getNotifications = async (req, res) => {
  try {
    const notifications = await Notification.find()
      .sort({ createdAt: -1 })
      .limit(100);

    const unreadCount = await Notification.countDocuments({ read: false });

    res.status(200).json({
      success: true,
      unreadCount,
      notifications
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const markNotificationRead = async (req, res) => {
  try {
    const notification = await Notification.findByIdAndUpdate(
      req.params.id,
      { $set: { read: true } },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found."
      });
    }

    res.status(200).json({
      success: true,
      notification
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const markAllNotificationsRead = async (req, res) => {
  try {
    const result = await Notification.updateMany(
      { read: false },
      { $set: { read: true } }
    );

    res.status(200).json({
      success: true,
      unreadCount: 0,
      updatedCount: result.modifiedCount
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  createNotification,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead
};
