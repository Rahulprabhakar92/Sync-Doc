import { Router } from "express";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import { signToken } from "../lib/auth.js"

const router =Router();

router.post("/signup",async(req,res)=>{
    const {email,password}=req.body || {}
    try {
    const user = await User.create({ email, passwordHash: await bcrypt.hash(password, 10) });
    res.status(201).json({ token: signToken(String(user._id)) });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: "email already used" });
    console.error(err);
    res.status(500).json({ error: "server error" });
  }
});
router.post("/login", async (req, res) => {
  const { email, password } = req.body || {};
  
  try {
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    const ok = user && (await bcrypt.compare(password, user.passwordHash));
    if (!ok) return res.status(401).json({ error: "wrong email or password" });
    res.json({ token: signToken(String(user._id)) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "server error" });
  } 
});
export default router;