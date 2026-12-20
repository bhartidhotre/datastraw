
const Pod = require("../models/Pod");
const Employee = require("../models/Employee");

// Create Pod
const createPod = async (req, res) => {
  try {
    const { podName, podCode, podLead, description, employeeIds = [] } = req.body;

    const members = [...new Set(employeeIds.map(String))];

    if (podLead && !members.includes(String(podLead))) {
      members.push(String(podLead));
    }

    const employees = await Employee.find({
      _id: { $in: members }
    });

    if (employees.length !== members.length) {
      return res.status(400).json({
        success: false,
        message: "One or more selected employees do not exist."
      });
    }

    const pod = await Pod.create({
      podName,
      podCode,
      podLead: podLead || null,
      description
    });

    await Employee.updateMany(
      { _id: { $in: members } },
      { $set: { podId: pod._id } }
    );

    res.status(201).json({
      success: true,
      message: "Pod created successfully",
      data: pod
    });
  } catch (error) {
    console.error("Create pod error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Pod name or code already exists."
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to create pod."
    });
  }
};

// Get all Pods with their lead and members
const getPods = async (req, res) => {
  try {
    const pods = await Pod.find()
      .populate("podLead", "name employeeCode email")
      .sort({ createdAt: -1 });

    const podsWithMembers = await Promise.all(
      pods.map(async (pod) => {
        const employees = await Employee.find({ podId: pod._id })
          .select("name employeeCode email status");

        return {
          ...pod.toObject(),
          employees
        };
      })
    );

    res.status(200).json({
      success: true,
      count: podsWithMembers.length,
      data: podsWithMembers
    });
  } catch (error) {
    console.error("Get pods error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch pods."
    });
  }
};

// Update Pod details and employee assignments
const updatePod = async (req, res) => {
  try {
    const { id } = req.params;
    const { podName, podCode, podLead, description, employeeIds } = req.body;

    const pod = await Pod.findById(id);

    if (!pod) {
      return res.status(404).json({
        success: false,
        message: "Pod not found."
      });
    }

    if (podName !== undefined) pod.podName = podName;
    if (podCode !== undefined) pod.podCode = podCode;
    if (description !== undefined) pod.description = description;

    if (podLead !== undefined) {
      pod.podLead = podLead || null;
    }

    let members;

    if (employeeIds !== undefined) {
      members = [...new Set(employeeIds.map(String))];

      const selectedLead = podLead !== undefined ? podLead : pod.podLead;

      if (selectedLead && !members.includes(String(selectedLead))) {
        members.push(String(selectedLead));
      }

      const employees = await Employee.find({
        _id: { $in: members }
      });

      if (employees.length !== members.length) {
        return res.status(400).json({
          success: false,
          message: "One or more selected employees do not exist."
        });
      }
    }

    await pod.save();

    if (members !== undefined) {
      await Employee.updateMany(
        {
          podId: pod._id,
          _id: { $nin: members }
        },
        { $set: { podId: null } }
      );

      await Employee.updateMany(
        { _id: { $in: members } },
        { $set: { podId: pod._id } }
      );
    }

    const updatedPod = await Pod.findById(id)
      .populate("podLead", "name employeeCode email");

    res.status(200).json({
      success: true,
      message: "Pod updated successfully",
      data: updatedPod
    });
  } catch (error) {
    console.error("Update pod error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Pod name or code already exists."
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to update pod."
    });
  }
};

// Delete Pod without deleting employees
const deletePod = async (req, res) => {
  try {
    const { id } = req.params;

    const pod = await Pod.findById(id);

    if (!pod) {
      return res.status(404).json({
        success: false,
        message: "Pod not found."
      });
    }

    // Remove Pod reference from its employees
    await Employee.updateMany(
      { podId: pod._id },
      { $set: { podId: null } }
    );

    await Pod.findByIdAndDelete(id);

    res.status(200).json({
      success: true,
      message: "Pod deleted successfully. Employees were not deleted."
    });
  } catch (error) {
    console.error("Delete pod error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete pod."
    });
  }
};

module.exports = {
  createPod,
  getPods,
  updatePod,
  deletePod
};
