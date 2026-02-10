/**
 * Standardized response utility function with automatic pagination handling
 * @param {Object} res - Express response object
 * @param {number} status - HTTP status code
 * @param {string} message - Response message
 * @param {boolean} success - Success status
 * @param {Object|Array} data - Response data
 * @param {Object} [paginationOptions] - Optional pagination options
 * @returns {Object} Formatted JSON response
 */
export const responseData = (
  res,
  status = 200,
  message = "",
  success = true,
  data = {},
  paginationOptions = null
) => {
  // Validate response object
  if (!res) {
    throw new Error("Response object is required.");
  }

  // Normalize data
  let items = [];
  let pagination = null;

  // Add null check to prevent error
  if (data === null) {
    data = []; // or data = {};
  }

  // Check if data is an array or has items
  if (Array.isArray(data)) {
    items = data;
  } else if (data.items) {
    items = data.items;
  } else if (data.dataValues) {
    // Handle Sequelize model instance
    items = [data.dataValues];
  } else if (typeof data === "object" && Object.keys(data).length > 0) {
    items = [data];
  }

  // Automatic pagination handling
  if (paginationOptions) {
    const {
      total = items.length,
      page = 1,
      limit = items.length,
    } = paginationOptions;

    pagination = {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNext: page * limit < total,
      hasPrev: page > 1,
    };
  }

  // Construct response
  const responseBody = {
    status,
    message,
    success,
    data: {
      items,
    },
  };

  // Add pagination if exists
  if (pagination) {
    responseBody.data.pagination = pagination;
  }

  return res.status(status).json(responseBody);
};
/**
 * Upload files to server
 * @param {Object} files - Files object from express-fileupload
 * @param {Object} options - Upload options
 * @param {String} options.basePath - Base upload path
 * @param {String} options.subPath - Sub directory path
 * @param {Array} options.allowedTypes - Allowed file extensions
 * @returns {Promise<Object>} Object with file paths
 */
export const uploadFiles = async (files, options) => {
  const { basePath = 'uploads', subPath = '', allowedTypes = ['jpg', 'jpeg', 'png', 'pdf'] } = options;
  
  // Create full upload directory path
  const uploadDir = path.join(process.cwd(), basePath, subPath);
  
  // Create directory if it doesn't exist
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  
  const uploadedFiles = {};
  
  // Process each file
  for (const [fieldName, file] of Object.entries(files)) {
    // Handle case where file is already a MultipartFile object
    const fileObj = file.name ? file : file[0];
    
    // Extract file information
    const fileName = fileObj.name;
    const fileExtension = path.extname(fileName).substring(1).toLowerCase();
    
    // Validate file type
    if (!allowedTypes.includes(fileExtension)) {
      throw new Error(`Invalid file type: ${fileExtension}. Allowed types: ${allowedTypes.join(', ')}`);
    }
    
    // Generate unique filename to prevent overwriting
    const uniqueFileName = `${fieldName}_${Date.now()}.${fileExtension}`;
    const filePath = path.join(uploadDir, uniqueFileName);
    const relativeFilePath = path.join(basePath, subPath, uniqueFileName);
    
    // Move file to upload directory
    try {
      await fileObj.mv(filePath);
      uploadedFiles[fieldName] = relativeFilePath.replace(/\\/g, '/');
    } catch (error) {
      logger.error(`Error moving file ${fileName}:`, error);
      throw new Error(`Failed to upload file ${fileName}`);
    }
  }
  
  return uploadedFiles;
};

// OPTION 1: Remove async from the functions (Recommended)
export const createDateWithCurrentTime = (dateString) => {
    const now = new Date();
    const hours = now.getHours();     // 0-23
    const minutes = now.getMinutes(); // 0-59
    const seconds = now.getSeconds(); // 0-59
    let dateOnly = dateString;
    
    // Ensure it's a string first
    if (typeof dateString !== 'string') {
        dateOnly = String(dateString);
    }
    if (dateOnly.includes('T')) {
        dateOnly = dateOnly.split("T")[0];
    } else if (dateOnly.includes(' ')) {
        dateOnly = dateOnly.split(" ")[0];
    }
    
    const timeString = `${dateOnly} ${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    return timeString;
}

export const createDateWithEndTime = (dateString) => {
    let dateOnly = dateString;
    
    // Ensure it's a string first
    if (typeof dateString !== 'string') {
        dateOnly = String(dateString);
    }
    if (dateOnly.includes('T')) {
        dateOnly = dateOnly.split("T")[0];
    } else if (dateOnly.includes(' ')) {
        dateOnly = dateOnly.split(" ")[0];
    }
    
    const timeString = `${dateOnly} 23:59:59`;
    return timeString;
}

/**
 * Calculate expected unload time (distance / 20 km/h)
 */
export const calculateExpectedLoadUnloadTime = (distanceKm, startDate) => {
    const travelHours = distanceKm / 20;

    const hours = Math.floor(travelHours);
    const minutes = Math.round((travelHours - hours) * 60);

    // Get current time manually
    const now = new Date();
    const currentHours = now.getHours();
    const currentMinutes = now.getMinutes();
    const currentSeconds = now.getSeconds();
    
    // Calculate total time
    let totalHours = currentHours + hours;
    let totalMinutes = currentMinutes + minutes;
    let totalSeconds = currentSeconds;
    
    // Handle minute overflow
    if (totalMinutes >= 60) {
        totalHours += Math.floor(totalMinutes / 60);
        totalMinutes = totalMinutes % 60;
    }
    
    // Calculate days to add and remaining hours
    const daysToAdd = Math.floor(totalHours / 24);
    const finalHours = totalHours % 24;
    
    // Get base date
    let dateStr = startDate;
    // Ensure it's a string first
    if (typeof startDate !== 'string') {
        dateStr = String(startDate);
    }
    if (dateStr.includes('T')) {
        dateStr = dateStr.split("T")[0];
    } else if (dateStr.includes(' ')) {
        dateStr = dateStr.split(" ")[0];
    }

    if (daysToAdd > 0) {
        // Manual date increment
        let [year, month, day] = dateStr.split('-').map(Number);
        day += daysToAdd;
        
        // Days in each month
        const daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
        
        // Check for leap year
        const isLeapYear = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
        if (isLeapYear) daysInMonth[1] = 29;
        
        // Handle month/year overflow
        while (day > daysInMonth[month - 1]) {
            day -= daysInMonth[month - 1];
            month++;
            if (month > 12) {
                month = 1;
                year++;
                // Recalculate leap year for new year
                const newIsLeapYear = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
                daysInMonth[1] = newIsLeapYear ? 29 : 28;
            }
        }
        
        dateStr = `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
    }
    
    // Format time components
    const hoursStr = finalHours.toString().padStart(2, '0');
    const minutesStr = totalMinutes.toString().padStart(2, '0');
    const secondsStr = totalSeconds.toString().padStart(2, '0');
    
    // Return in MySQL datetime format
    const expectedTime = `${dateStr} ${hoursStr}:${minutesStr}:${secondsStr}`;

    return expectedTime;
};

export default { responseData, uploadFiles, createDateWithCurrentTime, createDateWithEndTime, calculateExpectedLoadUnloadTime };
