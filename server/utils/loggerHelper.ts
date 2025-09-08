import { Request } from "express";

// Get info endpoint
export function getLogMetadata(req: Request): string {
    return `[${req.method} ${req.originalUrl}]`
}
