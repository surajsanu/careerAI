import express from "express"

import { getResume, uploadResume } from "../controllers/resume.controller.js"
import { upload } from "../middleware/multer.js"

const resumeRouter = express.Router()

const uploadResumeFile = (req,res,next) => {
    upload.single("resume")(req,res,(error) => {
        if(error){
            const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400
            return res.status(status).json({
                success:false,
                message:error.message
            })
        }
        next()
    })
}

resumeRouter.post("/upload",uploadResumeFile,uploadResume)

resumeRouter.get("/get-resume",getResume)

export default resumeRouter;