//creates the express app
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';


import authRoutes from './routes/authRoutes.js'
import categoryRoutes from './routes/categoryRoutes.js';
import postRoutes from './routes/postRoutes.js';


const app = express();

app.use(cors({
  origin: process.env.CLIENT_URL,
  credentials: true,
}));




app.use(express.json());
app.use(cookieParser());


app.get('/',(req, res)=>{
    res.send('API says heelooow')
});

app.use("/api/auth", authRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/posts", postRoutes);


export default app;