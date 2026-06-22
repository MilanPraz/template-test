const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const axios = require("axios");
const mime = require("mime-types");
const { checkFileExistsBeforeUpload } = require("./upload-file");
const xsite = require("../../xsite.json");

const DEFAULT_DOWNLOAD_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  Accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
};

const DOWNLOAD_FOLDER = path.join(path.resolve(), "data", "uploads");
const FOLDERS_JSON = path.join(path.resolve(), "data", "folders.json");
const ASSETS_JSON = path.join(path.resolve(), "data", "assets.json");

async function fetchProjectAssets(page = 1, limit = 50) {
  const { data } = await axios.get(
    `${xsite.url}/project/${xsite.projectId}/get-all-assets`,
    {
      params: { page, limit },
      headers: {
        "xsite-api-key": xsite["xsite-api-key"],
        "xsite-api-secret": xsite["xsite-api-secret"],
      },
    }
  );
  return data.data;
}

async function fetchAllProjectAssets() {
  let allAssets = [];
  let page = 1;
  const limit = 50;

  while (true) {
    const response = await fetchProjectAssets(page, limit);
    const assets = response.assets || [];

    if (assets.length === 0) {
      break;
    }

    allAssets = allAssets.concat(assets);
    console.log(`[INFO] Fetched page ${page} with ${assets.length} assets`);

    if (response.total && allAssets.length >= response.total) {
      break;
    }

    if (response.hasMore === false || response.hasNextPage === false) {
      break;
    }

    page++;
  }

  return allAssets;
}

async function fetchProjectFoldersPage(page = 1) {
  const { data } = await axios.get(
    `${xsite.url}/project/${xsite.projectId}/folder/get/project-folders`,
    {
      params: { page },
      headers: {
        "xsite-api-key": xsite["xsite-api-key"],
        "xsite-api-secret": xsite["xsite-api-secret"],
      },
    }
  );
  return data;
}

async function fetchProjectFolders() {
  try {
    let allFolders = [];
    let page = 1;

    while (true) {
      const response = await fetchProjectFoldersPage(page);
      const folders = response.data || [];

      if (folders.length === 0) {
        break;
      }

      allFolders = allFolders.concat(folders);
      console.log(`[INFO] Fetched page ${page} with ${folders.length} folders`);

      if (response.paginationData) {
        const { totalPage, currentPage } = response.paginationData;
        if (currentPage >= totalPage) {
          break;
        }
      }

      page++;
    }

    console.log(`[INFO] Total ${allFolders.length} folders fetched from API`);
    return allFolders;
  } catch (error) {
    console.warn(`[WARN] Failed to fetch folders:`, error.message);
    return [];
  }
}

function saveFoldersToJson(folders) {
  try {
    fs.writeFileSync(FOLDERS_JSON, JSON.stringify(folders, null, 2));
    console.log(`[INFO] Saved ${folders.length} folders to folders.json`);
  } catch (error) {
    console.error(`[ERROR] Failed to save folders to JSON:`, error.message);
    throw error;
  }
}

function saveAssetsToJson(assets) {
  try {
    fs.writeFileSync(ASSETS_JSON, JSON.stringify(assets, null, 2));
    console.log(`[INFO] Saved ${assets.length} assets to assets.json`);
  } catch (error) {
    console.error(`[ERROR] Failed to save assets to JSON:`, error.message);
    throw error;
  }
}

function loadFoldersFromJson() {
  try {
    if (!fs.existsSync(FOLDERS_JSON)) {
      console.log(`[INFO] No folders.json found`);
      return [];
    }
    const data = fs.readFileSync(FOLDERS_JSON, "utf-8");
    return JSON.parse(data);
  } catch (error) {
    console.error(`[ERROR] Failed to load folders from JSON:`, error.message);
    return [];
  }
}

function loadAssetsFromJson() {
  try {
    if (!fs.existsSync(ASSETS_JSON)) {
      console.log(`[INFO] No assets.json found`);
      return [];
    }
    const data = fs.readFileSync(ASSETS_JSON, "utf-8");
    return JSON.parse(data);
  } catch (error) {
    console.error(`[ERROR] Failed to load assets from JSON:`, error.message);
    return [];
  }
}

function urlToUniqueSlug(url) {
  const hash = crypto.createHash("md5").update(url).digest("hex").slice(0, 12);
  return `url_${hash}`;
}

async function generateFilename(file) {
  let filename = "unnamed_file";
  try {
    const parsed = new URL(file.url);
    const base = path.basename(parsed.pathname);

    if (path.extname(base)) {
      filename = base;
    } else {
      // No extension in URL path (e.g. encrypted-tbn0.gstatic.com/images?q=...)
      // Use HEAD to get Content-Type; fallback to unique name per URL to avoid collisions
      let ext = "jpg";
      try {
        const head = await axios.head(file.url, {
          headers: DEFAULT_DOWNLOAD_HEADERS,
          maxRedirects: 5,
          validateStatus: (status) => status < 400,
        });
        const mimeType = head.headers["content-type"]?.split(";")[0]?.trim();
        if (mimeType) ext = mime.extension(mimeType) || ext;
      } catch {
        // HEAD often fails for custom URLs (403, 405, etc.); keep .jpg
      }
      const uniqueBase =
        base && base !== "images" ? base : urlToUniqueSlug(file.url);
      filename = `${uniqueBase}.${ext}`;
    }
  } catch {
    filename = `fallback_${urlToUniqueSlug(file.url || "unknown")}.jpg`;
  }
  return filename;
}

async function downloadFileFromUrl(url, filePath) {
  const response = await axios({
    method: "GET",
    url,
    responseType: "stream",
    headers: DEFAULT_DOWNLOAD_HEADERS,
    maxRedirects: 5,
    validateStatus: (status) => status >= 200 && status < 400,
  });

  const writer = fs.createWriteStream(filePath);
  response.data.pipe(writer);

  return new Promise((resolve, reject) => {
    writer.on("finish", resolve);
    writer.on("error", reject);
    response.data.on("error", reject);
  });
}

async function downloadFile(file, folderId = null) {
  try {
    const filename = await generateFilename(file);
    const filePath = path.join(DOWNLOAD_FOLDER, filename);

    if (!fs.existsSync(filePath)) {
      await downloadFileFromUrl(file.url, filePath);
    }

    return await checkFileExistsBeforeUpload(
      [filename],
      file?.alternativeText,
      folderId
    );
  } catch (error) {
    // console.warn(`[WARN] Failed to process file ${file.url}:`, error.message);
    return null;
  }
}

async function createFoldersInStrapi(folders) {
  if (!folders || folders.length === 0) {
    console.log("[INFO] No folders to create");
    return {};
  }

  const folderMap = {};

  const sortedFolders = [...folders].sort((a, b) => {
    const getDepth = (f) => {
      let depth = 0;
      let current = f;
      while (current.parentId) {
        depth++;
        current = folders.find((folder) => folder.id === current.parentId);
        if (!current) break;
      }
      return depth;
    };
    return getDepth(a) - getDepth(b);
  });

  console.log(`[INFO] Creating ${folders.length} folders in Strapi...`);

  for (const folder of sortedFolders) {
    try {
      const whereClause = { name: folder.name };

      let parentFolderId = null;
      if (folder.parentId && folderMap[folder.parentId]) {
        parentFolderId = folderMap[folder.parentId];
      }

      const existingFolder = await strapi.db
        .query("plugin::upload.folder")
        .findOne({
          where: whereClause,
          populate: ["parent"],
        });

      if (existingFolder) {
        const existingParentId = existingFolder.parent?.id || null;
        if (existingParentId === parentFolderId) {
          console.log(`[SKIP] Folder already exists: ${folder.name}`);
          folderMap[folder.id] = existingFolder.id;
          continue;
        }
      }

      const folderData = {
        name: folder.name,
        parent: parentFolderId,
      };

      const createdFolder = await strapi
        .plugin("upload")
        .service("folder")
        .create(folderData);

      folderMap[folder.id] = createdFolder.id;
      console.log(
        `[OK] Created folder: ${folder.name} (path: ${createdFolder.path})`
      );
    } catch (error) {
      console.error(
        `[ERROR] Failed to create folder ${folder.name}:`,
        error.message
      );
    }
  }

  return folderMap;
}

async function fetchAndSaveProjectData() {
  try {
    console.log("[INFO] Fetching folders from API...");
    const folders = await fetchProjectFolders();
    saveFoldersToJson(folders);

    if (folders.length === 0) {
      console.log("[WARN] No folders found in API response");
    }

    console.log("[INFO] Fetching assets from API...");
    const assets = await fetchAllProjectAssets();
    saveAssetsToJson(assets);

    if (assets.length === 0) {
      console.log("[WARN] No assets found in API response");
    }

    console.log("[INFO] All data fetched and saved to JSON files");
    return { folders, assets };
  } catch (error) {
    console.error(`[ERROR] Failed to fetch and save data:`, error.message);
    throw error;
  }
}

async function downloadAllProjectFiles(app) {
  try {
    if (!fs.existsSync(DOWNLOAD_FOLDER)) {
      fs.mkdirSync(DOWNLOAD_FOLDER, { recursive: true });
    }

    let folders = loadFoldersFromJson();
    let assets = loadAssetsFromJson();

    if (folders.length === 0 && assets.length === 0) {
      console.log("[INFO] No JSON files found, fetching from API...");
      const data = await fetchAndSaveProjectData();
      folders = data.folders;
      assets = data.assets;
    }

    const folderMap = await createFoldersInStrapi(folders);

    if (!assets || assets.length === 0) {
      console.log("[INFO] No files to download");
      return;
    }

    console.log(`[INFO] Starting download of ${assets.length} files...`);

    for (const file of assets) {
      const strapiFolderId =
        file.folderId && folderMap[file.folderId]
          ? folderMap[file.folderId]
          : null;

      await downloadFile(file, strapiFolderId);
    }

    console.log("[INFO] All downloads complete");
  } catch (error) {
    console.error(`[ERROR] Download process failed: ${error.message}`);
    throw error;
  }
}

module.exports = {
  downloadAllProjectFiles,
  downloadFile,
  fetchAllProjectAssets,
  fetchProjectFolders,
  createFoldersInStrapi,
  fetchAndSaveProjectData,
  loadFoldersFromJson,
  loadAssetsFromJson,
};

