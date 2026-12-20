
const Brand = require("../models/Brand");
const BrandProcess = require("../models/BrandProcess");
const EmployeeAssignment = require("../models/EmployeeAssignment");
const RosterEntry = require("../models/RosterEntry");
const RosterGap = require("../models/RosterGap");

const createBrand = async (req, res) => {
    try {
        const { brandName, brandCode, website, description } = req.body;

        if (!brandName || !brandCode) {
            return res.status(400).json({
                success: false,
                message: "Brand name and brand code are required."
            });
        }

        const brand = await Brand.create({
            brandName,
            brandCode,
            website,
            description
        });

        res.status(201).json({
            success: true,
            message: "Brand created successfully.",
            brand
        });
    } catch (error) {
        res.status(error.code === 11000 ? 409 : 500).json({
            success: false,
            message: error.code === 11000
                ? "Brand code already exists."
                : error.message
        });
    }
};

const getBrands = async (req, res) => {
    try {
        const brands = await Brand.find().sort({ createdAt: -1 });

        const brandsWithProcesses = await Promise.all(
            brands.map(async (brand) => {
                const processes = await BrandProcess.find({
                    brandId: brand._id
                }).sort({ createdAt: 1 });

                return {
                    ...brand.toObject(),
                    processes
                };
            })
        );

        res.status(200).json({
            success: true,
            brands: brandsWithProcesses
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const updateBrand = async (req, res) => {
    try {
        const brand = await Brand.findByIdAndUpdate(
            req.params.id,
            req.body,
            {
                new: true,
                runValidators: true
            }
        );

        if (!brand) {
            return res.status(404).json({
                success: false,
                message: "Brand not found."
            });
        }

        res.status(200).json({
            success: true,
            message: "Brand updated successfully.",
            brand
        });
    } catch (error) {
        res.status(error.code === 11000 ? 409 : 500).json({
            success: false,
            message: error.code === 11000
                ? "Brand code already exists."
                : error.message
        });
    }
};

const deleteBrand = async (req, res) => {
    try {
        const brand = await Brand.findById(req.params.id);

        if (!brand) {
            return res.status(404).json({
                success: false,
                message: "Brand not found."
            });
        }

        const [assignmentCount, rosterEntryCount, rosterGapCount] =
            await Promise.all([
                EmployeeAssignment.countDocuments({ brandId: brand._id }),
                RosterEntry.countDocuments({ brandId: brand._id }),
                RosterGap.countDocuments({ brandId: brand._id })
            ]);

        if (assignmentCount || rosterEntryCount || rosterGapCount) {
            return res.status(409).json({
                success: false,
                message: "Brand has assignments or roster history. Deactivate it instead of deleting it."
            });
        }

        await BrandProcess.deleteMany({ brandId: brand._id });
        await brand.deleteOne();

        res.status(200).json({
            success: true,
            message: "Brand and its processes deleted successfully."
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

module.exports = {
    createBrand,
    getBrands,
    updateBrand,
    deleteBrand
};
