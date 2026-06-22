"use strict";
const fs = require("fs-extra");
const path = require("path");
const mime = require("mime-types");

const UPLOAD_FOLDER = path.join(path.resolve(), "data", "uploads");

function getFileData(fileName) {
  const filePath = path.join(UPLOAD_FOLDER, fileName);

  if (!fs.existsSync(filePath)) {
    return null;
  }

  const stats = fs.statSync(filePath);
  const ext = path.extname(fileName).substring(1);

  return {
    filepath: filePath,
    originalFileName: fileName,
    size: stats.size,
    mimetype: mime.lookup(ext) || "application/octet-stream",
  };
}

function normalizeFileName(file) {
  if (typeof file === "string") {
    return file.split("/").pop();
  }
  if (file?.name) {
    const baseName = file.name.split("/").pop();
    let ext = file.ext ? file.ext : path.extname(baseName);
    if (ext && !ext.startsWith(".")) ext = `.${ext}`;
    return `${path.basename(baseName, path.extname(baseName))}${ext}`;
  }
  return null;
}

async function findExistingFile(fileName) {
  const parsed = path.parse(fileName);
  const baseName = parsed.name;
  const ext = parsed.ext;

  return await strapi.query("plugin::upload.file").findOne({
    where: {
      name: baseName,
      ext: ext || null,
    },
  });
}

async function uploadFileToStrapi(
  fileData,
  fileName,
  alternativeText = "",
  folderId = null,
) {
  let folderPath = "/";
  if (folderId) {
    const folder = await strapi.db
      .query("plugin::upload.folder")
      .findOne({ where: { id: folderId } });

    if (folder) {
      folderPath = folder.path;
    }
  }

  // Extract only file-related data, exclude metadata like alternativeText
  const { alternativeText: _, ...pureFileData } = fileData;

  const uploadData = {
    files: pureFileData,
    data: {
      fileInfo: {
        name: fileName,
        alternativeText: alternativeText || "",
        folder: folderId,
        folderPath: folderPath,
      },
    },
  };

  const [uploadedFile] = await strapi
    .plugin("upload")
    .service("upload")
    .upload(uploadData);

  return uploadedFile;
}

async function processFile(fileName, alternativeText, folderId = null) {
  const existingFile = await findExistingFile(fileName);
  if (existingFile) {
    // console.log(`[SKIP] File already exists in Strapi: ${fileName}`);
    return { success: true, file: existingFile, isNew: false };
  }

  const fileData = getFileData(fileName);
  if (!fileData) {
    return { success: false, error: `File not found: ${fileName}` };
  }

  try {
    const parsed = path.parse(fileName);
    const uploadedFile = await uploadFileToStrapi(
      fileData,
      parsed.name,
      alternativeText,
      folderId,
    );

    console.log(`[OK] Uploaded new file: ${fileName}`);
    return { success: true, file: uploadedFile, isNew: true };
  } catch (error) {
    console.error(`[ERROR] Upload failed for ${fileName}: ${error.message}`);
    return { success: false, error: error.message };
  }
}

async function checkFileExistsBeforeUpload(
  fileNames,
  alternativeText,
  folderId = null,
) {
  if (!Array.isArray(fileNames) || fileNames.length === 0) {
    return [];
  }

  const processedFiles = [];

  for (const file of fileNames) {
    const fileName = normalizeFileName(file);
    if (!fileName) continue;
    const result = await processFile(fileName, alternativeText, folderId);

    if (result.success) {
      processedFiles.push(result.file);
    }
  }

  return processedFiles.length === 1 ? processedFiles[0] : processedFiles;
}

module.exports = {
  checkFileExistsBeforeUpload,
  uploadFile: uploadFileToStrapi,
  getFileData,
};
