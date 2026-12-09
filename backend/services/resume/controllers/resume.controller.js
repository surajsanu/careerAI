

// pdf  ---->  pdf Storage  ---> text ---> llm ---> agent ---> prompt ---> data ---> save mongoDb ---> redis -->pdf delete ---> resume data ( score , missing skills , recommen.)

import redis from "../../../shared/redis/redis.js";
import { resumeAgent } from "../agents/resume.agent.js";
import extractText from "../config/pdf.js";
import Resume from "../models/resume.model.js";
import fs from "fs/promises"

const textValue = (...values) => {
    const value = values.find((item) => item !== undefined && item !== null)
    if(Array.isArray(value)){
        return value.map((item) => String(item)).join(", ")
    }
    return value === undefined ? "" : String(value)
}

const normalizeEntries = (entries, field, mapper) => {
    if(!Array.isArray(entries)){
        throw new Error(`Resume analyzer returned invalid ${field}`)
    }
    return entries.map((entry, index) => {
        if(!entry || typeof entry !== "object" || Array.isArray(entry)){
            throw new Error(`Resume analyzer returned invalid ${field} entry at index ${index}`)
        }
        return mapper(entry)
    })
}


export const uploadResume = async (req,res) => {
    const file = req.file;
    try {
        if(!file){
            return res.status(400).json({
                success:false,
                message:"Resume PDF is required"
            })
        }
        const userId = req.headers["x-user-id"];

          if(!userId){
            return res.status(400).json({
                success:false,
                message:"UserId is required"
            })
        }

        const resumeText = await extractText(file.path)

        const aiResponse = await resumeAgent(resumeText)

        const responseText = Array.isArray(aiResponse)
            ? aiResponse.map((block) => typeof block === "string" ? block : block.text ?? "").join("")
            : aiResponse
        if(typeof responseText !== "string"){
            throw new Error("Resume analyzer returned an invalid response")
        }
        const resumeData = JSON.parse(responseText.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, ""))
        if(!resumeData || typeof resumeData !== "object" || Array.isArray(resumeData)){
            throw new Error("Resume analyzer returned invalid resume data")
        }
        if(typeof resumeData.score !== "number" || !Number.isFinite(resumeData.score)){
            throw new Error("Resume analyzer did not return a valid score")
        }

        resumeData.projects = normalizeEntries(resumeData.projects, "projects", (project) => ({
            name: textValue(project.name, project.title),
            techStack: textValue(project.techStack, project.technologies),
            github: textValue(project.github, project.githubUrl, project.url),
            description: textValue(project.description),
        }))
        resumeData.education = normalizeEntries(resumeData.education, "education", (education) => ({
            college: textValue(education.college, education.institution, education.school),
            degree: textValue(education.degree),
            branch: textValue(education.branch, education.field, education.major),
            cgpa: textValue(education.cgpa, education.gpa),
            year: textValue(education.year, education.graduationYear, education.duration),
        }))
        resumeData.experience = normalizeEntries(resumeData.experience, "experience", (experience) => ({
            company: textValue(experience.company, experience.organization),
            role: textValue(experience.role, experience.title),
            duration: textValue(experience.duration),
            description: textValue(
                experience.description,
                Array.isArray(experience.responsibilities)
                    ? experience.responsibilities.join("\n")
                    : experience.responsibilities
            ),
        }))

        let resume = await Resume.findOne({userId})

        if(resume){
            Object.assign(resume,{
                ...resumeData,
                extractedText:resumeText

            }    
            )
            await resume.save()
        }else{
            resume = await Resume.create({
                userId,
                extractedText:resumeText,
                ...resumeData
            })
        }

        await redis.set(`resume:${userId}`,JSON.stringify(resume));

        return res.status(200).json({
            success:true,
            message:"Resume analyzed successfully",
            data:resume
        })

        
    } catch (error) {
        console.log(error)

        return res.status(500).json({
            success:false,
            message:error.message,
        })
    } finally {
        if(file?.path){
            try{
                await fs.unlink(file.path)
            }catch(cleanupError){
                console.error("Failed to remove uploaded resume:", cleanupError)
            }
        }
    }
}


export const getResume = async (req,res) => {
    try {
        const userId = req.headers["x-user-id"];

    const cache = await redis.get(`resume:${userId}`)

    if(cache){
        return res.status(200).json({
            success:true,
            source:"redis",
            data:JSON.parse(cache)
        })
    }
    const resume = await Resume.findOne({userId})

    if(!resume){
        return res.status(404).json({
            success:false,
            message:"resume not found"
        })
    }

    await redis.set(`resume:${userId}`,JSON.stringify(resume));
   

     return res.status(200).json({
            success:true,
            source:"mongoDb",
            data:resume
        })
        
    } catch (error) {
        console.log(error)
         return res.status(500).json({
            success:false,
            message:error.message,
        })
    }
    


}