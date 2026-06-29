require('dotenv').config()

const express = require('express')
const cors = require('cors')
const multer = require('multer')
const { GoogleGenerativeAI } = require('@google/generative-ai')

const app = express()
const upload = multer({ storage: multer.memoryStorage() }) // store file in memory, not disk
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY)

app.use(cors())
app.use(express.json())

app.post('/analyze-photo', upload.single('photo'), async (req, res) => {
    // upload.single('photo') means we expect one file with field name 'photo'
    // req.file is what multer gives us after processing the upload

    if (!req.file) {
        return res.status(400).json({ error: 'No photo uploaded' })
    }

    try {
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' })
        // Convert the uploaded file buffer to base64
        // Gemini Vision requires images as base64 strings, not raw buffers
        const base64Image = req.file.buffer.toString('base64')

        const imagePart = {
            inlineData: {
                data: base64Image,
                mimeType: req.file.mimetype // e.g. 'image/jpeg' or 'image/png'
            }
        }

        const prompt = `You are analyzing a photo submitted for a garbage reporting app in a small Indian town.

Return ONLY a valid JSON object with exactly these two fields:
{
  "waste_type": "one of: Plastic Waste, Organic Waste, Construction Debris, Mixed Waste, Medical Waste, Unknown",
  "description": "one sentence describing what you see in the photo and where the garbage appears to be located"
}

Do not include any explanation, markdown, or extra text. Only the JSON object.`

        const result = await model.generateContent([prompt, imagePart])
        const text = result.response.text()

        // Strip markdown code fences if Gemini wraps the response in ```json ... ```
        const cleaned = text.replace(/```json|```/g, '').trim()
        const parsed = JSON.parse(cleaned)

        res.json(parsed)
    } catch (err) {
        console.error('Gemini error:', err.message)
        res.status(500).json({ error: 'Failed to analyze photo' })
    }
})

const PORT = process.env.PORT || 3001
app.listen(PORT, () => console.log(`dumpit-server running on port ${PORT}`))