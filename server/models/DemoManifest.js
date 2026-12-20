const mongoose = require("mongoose");

const demoManifestSchema = new mongoose.Schema(
    {
        manifestKey: {
            type: String,
            required: true,
            unique: true
        },
        status: {
            type: String,
            enum: ["seeding", "complete"],
            required: true
        },
        records: [
            {
                modelName: {
                    type: String,
                    required: true
                },
                documentId: {
                    type: mongoose.Schema.Types.ObjectId,
                    required: true
                }
            }
        ],
        counts: [
            {
                modelName: {
                    type: String,
                    required: true
                },
                count: {
                    type: Number,
                    required: true
                }
            }
        ]
    },
    { timestamps: true }
);

module.exports = mongoose.model(
    "DemoManifest",
    demoManifestSchema,
    "demo_manifests"
);
