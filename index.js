// index.js
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const { google } = require('googleapis');
const { Client, middleware } = require('@line/bot-sdk');

// LINE configuration
const config = {
    channelAccessToken: process.env.LINE_CHANNEL_ACCESS_TOKEN,
    channelSecret: process.env.LINE_CHANNEL_SECRET,
};

// Google Drive configuration
const SCOPES = ['https://www.googleapis.com/auth/drive.file'];
const KEYFILEPATH = process.env.GOOGLE_SERVICE_ACCOUNT_KEY_PATH;
const auth = new google.auth.GoogleAuth({
    keyFile: KEYFILEPATH,
    scopes: SCOPES,
});
const drive = google.drive({ version: 'v3', auth });

// Folder IDs
const FOLDER_IDS = {
    images: process.env.FOLDER_IMAGES_ID,
    documents: process.env.FOLDER_DOCUMENTS_ID,
    videos: process.env.FOLDER_VIDEOS_ID,
    others: process.env.FOLDER_OTHERS_ID,
    logs: process.env.FOLDER_LOGS_ID,
};

// Initialize LINE client
const client = new Client(config);
const app = express();
app.use(express.json());
app.post('/webhook', middleware(config), async (req, res) => {
    try {
        const events = req.body.events;
        for (const event of events) {
            if (event.type === 'message') {
                const message = event.message;
                if (message.type === 'file' || message.type === 'image' || message.type === 'video' || message.type === 'audio') {
                    const stream = await client.getMessageContent(message.id);
                    const buffer = Buffer.from([]);
                    stream.on('data', (chunk) => buffer = Buffer.concat([buffer, chunk]));
                    stream.on('end', async () => {
                        let folderId = FOLDER_IDS.others;
                        if (message.type === 'image') folderId = FOLDER_IDS.images;
                        else if (message.type === 'video') folderId = FOLDER_IDS.videos;
                        else if (message.type === 'audio') folderId = FOLDER_IDS.documents; // อาจใช้ Documents
                        const fileName = message.fileName || `${message.id}.${message.type}`;
                        await drive.files.create({
                            requestBody: {
                                name: fileName,
                                parents: [folderId],
                            },
                            media: {
                                mimeType: message.type + '/*',
                                body: Buffer.from(buffer),
                            },
                        });
                    });
                }
                // ตอบกลับข้อความยืนยัน
                await client.replyMessage(event.replyToken, {
                    type: 'text',
                    text: 'ไฟล์ถูกอัปโหลดไป Google Drive เรียบร้อยแล้ว',
                });
            }
        }
        res.status(200).send('OK');
    } catch (err) {
        console.error(err);
        res.status(500).send(err.toString());
    }
});

// Run Express server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`LINE Bot is running on port ${PORT}`));
