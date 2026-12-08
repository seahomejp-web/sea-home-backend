"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadToLocal = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const uuid_1 = require("uuid");
const environment_config_1 = __importDefault(require("../config/environment.config"));
const uploadToLocal = (buffer, originalName, mimeType, folder) => __awaiter(void 0, void 0, void 0, function* () {
    // Ensure uploads directory exists
    const folderPath = path_1.default.join(environment_config_1.default.UPLOADS_DIR, folder);
    if (!fs_1.default.existsSync(folderPath)) {
        fs_1.default.mkdirSync(folderPath, { recursive: true });
    }
    // Generate unique filename
    const fileExtension = originalName.split('.').pop();
    const fileName = `${(0, uuid_1.v4)()}.${fileExtension}`;
    const filePath = path_1.default.join(folderPath, fileName);
    // Write file to disk
    fs_1.default.writeFileSync(filePath, buffer);
    // Return relative URL path
    return `/uploads/${folder}/${fileName}`;
});
exports.uploadToLocal = uploadToLocal;
