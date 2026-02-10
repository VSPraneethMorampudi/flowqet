import User from "../models/user.model.js";
import Company from "../models/company.model.js";
import { responseData } from "../utils/helpers.js";
import logger from "../utils/logger.js";
import { Op } from "sequelize";
import fs from "fs";
import path from "path";

// Create a new user
export const createUser = async (req, res) => {
  try {
    const {
      uName,
      uMobile,
      uEmail,
      uRoleId,
      uProofId,
      uPanNum,
      uStatus = 1,
    } = req.body;


    // Validate email format only if email is provided
    if (uEmail && uEmail.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(uEmail.trim())) {
        return responseData(
          res,
          400,
          req.__("users.invalid_email") || "Invalid email format",
          false,
          { field: "uEmail", value: uEmail }
        );
      }
    }

    // Validate mobile number format (assuming Indian mobile number: 10 digits)
    const mobileRegex = /^[6-9]\d{9}$/;
    if (!mobileRegex.test(uMobile.trim())) {
      return responseData(
        res,
        400,
        req.__("users.invalid_mobile") || "Invalid mobile number format. Mobile number should be 10 digits starting with 6-9",
        false,
        { field: "uMobile", value: uMobile }
      );
    }

    // Get company ID from authenticated user
    const uCompId = req.user.uCompId;

    // Check if company has reached maximum user limit (10 users per company)
    const existingUserCount = await User.count({
      where: { uCompId }
    });

    if (existingUserCount >= 10) {
      // Remove temp files if limit exceeded
      if (req.files) {
        Object.values(req.files)
          .flat()
          .forEach((file) => {
            fs.unlink(file.path, (err) => {
              if (err) logger.error(`Failed to delete temp file: ${file.path}`);
            });
          });
      }

      return responseData(
        res,
        400,
        req.__("users.max_limit_exceeded") || "Maximum user limit (5) exceeded for this company",
        false,
        { currentUserCount: existingUserCount, maxLimit: 5 }
      );
    }

    // Handle file uploads if they exist
    const profileImg =
      req.files && req.files.uProfileImg
        ? req.files.uProfileImg[0].filename
        : null;
    const proofFile =
      req.files && req.files.uProofFile
        ? req.files.uProofFile[0].filename
        : null;
    const panFile =
      req.files && req.files.uPanFile ? req.files.uPanFile[0].filename : null;

    // Move files from temp to permanent directory
    const moveFiles = async () => {
      const finalDir = `./uploads/users/${uCompId}`;
      if (!fs.existsSync(finalDir)) {
        fs.mkdirSync(finalDir, { recursive: true });
      }

      const moveFile = async (filename) => {
        if (!filename) return null;
        const oldPath = path.join("./uploads/users/temp", filename);
        const newPath = path.join(finalDir, filename);
        await fs.promises.rename(oldPath, newPath);
        return `/uploads/users/${uCompId}/${filename}`;
      };

      const profileImgPath = await moveFile(profileImg);
      const proofFilePath = await moveFile(proofFile);
      const panFilePath = await moveFile(panFile);

      return { profileImgPath, proofFilePath, panFilePath };
    };

    // Check if user with this mobile already exists
    const existingUser = await User.findOne({
      where: { uMobile },
    });

    if (existingUser) {
      // Remove temp files if user already exists
      if (req.files) {
        Object.values(req.files)
          .flat()
          .forEach((file) => {
            fs.unlink(file.path, (err) => {
              if (err) logger.error(`Failed to delete temp file: ${file.path}`);
            });
          });
      }

      return responseData(
        res,
        400,
        req.__("users.mobile_exists"),
        false
      );
    }

    // Move files to permanent location
    const { profileImgPath, proofFilePath, panFilePath } = await moveFiles();

    // Create new user
    const newUser = await User.create({
      uName,
      uMobile,
      uEmail,
      uRoleId,
      uCompId,
      uProofId,
      uPanNum,
      uProfileImg: profileImgPath,
      uProofFile: proofFilePath,
      uPanFile: panFilePath,
      uStatus,
      uVerified: 1, // Set as verified since admin is creating
    });

    return responseData(res, 201, req.__("users.created"), true, {
      user: {
        uId: newUser.uId,
        uName: newUser.uName,
        uMobile: newUser.uMobile,
        uEmail: newUser.uEmail,
        uRoleId: newUser.uRoleId,
      },
    });
  } catch (error) {
    logger.error("Create user error:", error);

    // Clean up any uploaded files on error
    if (req.files) {
      Object.values(req.files)
        .flat()
        .forEach((file) => {
          fs.unlink(file.path, (err) => {
            if (err) logger.error(`Failed to delete temp file: ${file.path}`);
          });
        });
    }

    return responseData(res, 500, req.__("users.create_failed"), false, {
      error: error.message,
    });
  }
};

// Update an existing user
export const updateUser = async (req, res) => {
  try {
    const uId = req.params.uId;
    const { uName, uMobile, uEmail, uRoleId, uProofId, uPanNum, uStatus } =
      req.body;

    // Validate email format if provided
    if (uEmail && uEmail.trim() !== "") {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(uEmail.trim())) {
        return responseData(
          res,
          400,
          req.__("users.invalid_email") || "Invalid email format",
          false,
          { field: "uEmail", value: uEmail }
        );
      }
    }

    // Validate mobile number format if provided
    if (uMobile && uMobile.trim() !== "") {
      const mobileRegex = /^[6-9]\d{9}$/;
      if (!mobileRegex.test(uMobile.trim())) {
        return responseData(
          res,
          400,
          req.__("users.invalid_mobile") || "Invalid mobile number format. Mobile number should be 10 digits starting with 6-9",
          false,
          { field: "uMobile", value: uMobile }
        );
      }
    }

    // Get company ID from authenticated user
    const uCompId = req.user.uCompId;
    
    // Find user by ID
    const user = await User.findOne({
      where: {
        uId,
        uCompId, // Ensure user belongs to the same company
      },
    });

    // Check if user exists
    if (!user) {
      // Clean up any uploaded files
      if (req.files) {
        Object.values(req.files)
          .flat()
          .forEach((file) => {
            fs.unlink(file.path, (err) => {
              if (err) logger.error(`Failed to delete temp file: ${file.path}`);
            });
          });
      }

      return responseData(res, 404, req.__("users.user_not_found"), false);
    }

    // Check if trying to update owner (role ID 1)
    if (user.uRoleId === 1) {
      return responseData(res, 400, req.__("users.cannot_update_owner"), false);
    }

    // Check if mobile number is being changed and if it already exists
    if (uMobile && uMobile.trim() !== "" && uMobile !== user.uMobile) {
      const existingUserWithMobile = await User.findOne({
        where: {
          uMobile: uMobile.trim(),
          uId: { [Op.ne]: uId } // Exclude current user
        },
      });

      if (existingUserWithMobile) {
        return responseData(res, 400, req.__("users.mobile_exists"), false);
      }
    }

    // Check if email is being changed and if it already exists
    if (uEmail && uEmail.trim() !== "" && uEmail !== user.uEmail) {
      const existingUserWithEmail = await User.findOne({
        where: {
          uEmail: uEmail.trim(),
          uId: { [Op.ne]: uId } // Exclude current user
        },
      });

      if (existingUserWithEmail) {
        return responseData(
          res, 
          400, 
          req.__("users.email_exists") || "Email already exists", 
          false,
          { field: "uEmail", value: uEmail }
        );
      }
    }

    // Handle file uploads if they exist
    const profileImg =
      req.files && req.files.uProfileImg
        ? req.files.uProfileImg[0].filename
        : null;
    const proofFile =
      req.files && req.files.uProofFile
        ? req.files.uProofFile[0].filename
        : null;
    const panFile =
      req.files && req.files.uPanFile ? req.files.uPanFile[0].filename : null;

    // Move files from temp to permanent directory
    const moveFiles = async () => {
      const finalDir = `./uploads/users/${uCompId}`;
      if (!fs.existsSync(finalDir)) {
        fs.mkdirSync(finalDir, { recursive: true });
      }

      const moveFile = async (filename, oldFilePath) => {
        if (!filename) return oldFilePath;
        const oldPath = path.join("./uploads/users/temp", filename);
        const newPath = path.join(finalDir, filename);
        await fs.promises.rename(oldPath, newPath);

        // Delete old file if it exists and is different
        if (oldFilePath && oldFilePath.includes("/")) {
          const oldFileName = oldFilePath.split("/").pop();
          const oldFullPath = path.join(finalDir, oldFileName);
          if (fs.existsSync(oldFullPath) && oldFileName !== filename) {
            fs.unlink(oldFullPath, (err) => {
              if (err)
                logger.error(`Failed to delete old file: ${oldFullPath}`);
            });
          }
        }

        return `/uploads/users/${uCompId}/${filename}`;
      };

      const profileImgPath = await moveFile(profileImg, user.uProfileImg);
      const proofFilePath = await moveFile(proofFile, user.uProofFile);
      const panFilePath = await moveFile(panFile, user.uPanFile);

      return { profileImgPath, proofFilePath, panFilePath };
    };

    // Move files to permanent location
    const { profileImgPath, proofFilePath, panFilePath } = await moveFiles();


    // Update user
    await user.update({
      uName: uName ? uName.trim() : user.uName,
      uMobile: uMobile ? uMobile.trim() : user.uMobile,
      uEmail: uEmail ? uEmail.trim() : user.uEmail,
      uRoleId: uRoleId || user.uRoleId,
      uProofId: uProofId || user.uProofId,
      uPanNum: uPanNum ? uPanNum.trim() : user.uPanNum,
      uProfileImg: profileImgPath,
      uProofFile: proofFilePath,
      uPanFile: panFilePath,
      uStatus: uStatus !== undefined ? uStatus : user.uStatus,
    });

    return responseData(res, 200, req.__("users.updated") || "User updated successfully", true, {
      user: {
        uId: user.uId,
        uName: user.uName,
        uMobile: user.uMobile,
        uEmail: user.uEmail,
        uRoleId: user.uRoleId,
        uStatus: user.uStatus,
      },
    });
  } catch (error) {
    logger.error("Update user error:", error);
    console.log("error", error);
    // Clean up any uploaded files on error
    if (req.files) {
      Object.values(req.files)
        .flat()
        .forEach((file) => {
          fs.unlink(file.path, (err) => {
            if (err) logger.error(`Failed to delete temp file: ${file.path}`);
          });
        });
    }
    console.log("err", error);
    return responseData(res, 500, "Failed to update user", false, {
      error: error.message,
    });
  }
};

// Delete a user
export const deleteUser = async (req, res) => {
  try {
    const uId = req.params.uId;
    const uCompId = req.user.uCompId;

    // Find user by ID
    const user = await User.findOne({
      where: {
        uId,
        uCompId, // Ensure user belongs to the same company
      },
    });

    if (!user) {
      return responseData(res, 404, req.__("users.user_not_found"), false);
    }

    if (user.uRoleId === 1) {
      return responseData(res, 400, req.__("users.cannot_delete_owner"), false);
    }

    // Soft delete by updating status to 0
    await user.update({ uStatus: 0 });

    return responseData(res, 200, req.__("users.user_deleted"), true);
  } catch (error) {
    logger.error("Delete user error:", error);

    return responseData(res, 500, req.__("users.delete_failed"), false, {
      error: error.message,
    });
  }
};

// Get all users by company
export const getUsersByCompany = async (req, res) => {
  try {
    const uCompId = req.user.uCompId;

    // Get all active users for the company
    const users = await User.findAll({
      where: {
        uCompId,
      },
      attributes: [
        "uId",
        "uName",
        "uMobile",
        "uEmail",
        "uRoleId",
        "uStatus",
        "createdAt",
      ],
      order: [["createdAt", "DESC"]],
    });

    return responseData(res, 200, req.__("users.users_retrieved"), true, {
      users,
    });
  } catch (error) {
    logger.error("Get users error:", error);

    return responseData(res, 500, req.__("users.users_retrieved_failed"), false, {
      error: error.message,
    });
  }
};

// Get detailed user information by ID
export const getUserDetailsById = async (req, res) => {
  try {
    const uId = req.params.uId;
    const uCompId = req.user.uCompId;

    // Find user by ID with detailed information
    const user = await User.findOne({
      where: {
        uId,
        uCompId, // Ensure user belongs to the same company
      },
      attributes: {
        exclude: ["uPassword", "uOtp"],
      },
      include: [
        {
          model: Company,
          as: "Company",
          attributes: ["compId", "compName"],
        },
      ],
    });

    if (!user) {
      return responseData(res, 404, req.__("users.user_not_found"), false);
    }

    return responseData(res, 200, req.__("users.user_details_retrieved"), true, {
      user,
    });
  } catch (error) {
    logger.error("Get user details error:", error);

    return responseData(res, 500, req.__("users.user_details_retrieved_failed"), false, {
      error: error.message,
    });
  }
};
