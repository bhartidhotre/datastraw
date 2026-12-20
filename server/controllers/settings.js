const ApplicationSettings = require("../models/ApplicationSettings");

const validateDays = days =>
  Array.isArray(days) &&
  days.every(day => Number.isInteger(day) && day >= 0 && day <= 6);

const getSettings = async (req, res) => {
  try {
    let settings = await ApplicationSettings.findOne();

    if (!settings) {
      settings = await ApplicationSettings.create({});
    }

    res.status(200).json({
      success: true,
      settings
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const updateSettings = async (req, res) => {
  try {
    const allowed = [
      "companyName",
      "defaultOperatingDays",
      "defaultWeeklyOffDays",
      "defaultHolidayPolicy",
      "rosterGenerationPreference"
    ];

    const updates = {};

    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    if (
      updates.defaultOperatingDays !== undefined &&
      (!validateDays(updates.defaultOperatingDays) ||
        updates.defaultOperatingDays.length === 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Default operating days must contain valid weekdays."
      });
    }

    if (
      updates.defaultWeeklyOffDays !== undefined &&
      !validateDays(updates.defaultWeeklyOffDays)
    ) {
      return res.status(400).json({
        success: false,
        message: "Default weekly-off days must contain valid weekdays."
      });
    }

    if (
      updates.defaultHolidayPolicy !== undefined &&
      !["operate", "off"].includes(updates.defaultHolidayPolicy)
    ) {
      return res.status(400).json({
        success: false,
        message: "Default holiday policy must be operate or off."
      });
    }

    if (
      updates.rosterGenerationPreference !== undefined &&
      !["balanced", "primary-first"].includes(
        updates.rosterGenerationPreference
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid roster generation preference."
      });
    }

    if (
      updates.companyName !== undefined &&
      !String(updates.companyName).trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Company name is required."
      });
    }

    let settings = await ApplicationSettings.findOne();

    if (!settings) {
      settings = await ApplicationSettings.create(updates);
    } else {
      settings = await ApplicationSettings.findByIdAndUpdate(
        settings._id,
        { $set: updates },
        { new: true, runValidators: true }
      );
    }

    res.status(200).json({
      success: true,
      message: "Settings saved successfully.",
      settings
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = { getSettings, updateSettings };
