import { credentialsLimit, uploadLimit, refreshLimit } from "../middlewares/security.middleware.js";
import { Router } from 'express';
import { loginUser, registerUser} from '../controllers/user.controller.js';
import { upload } from '../middlewares/multer.middleware.js';
import { verifyJWT, optionalVerifyJWT } from '../middlewares/auth.middleware.js';
import {
     logoutUser,
     refreshAccessToken,
     changeCurrentPassword,
     getCurrentUser,
     updateAccountDetails,
     updateUserAvatar,
     updateUsercoverImage,
     getUserChannelProfile,
     getWatchHistory

} from '../controllers/user.controller.js';

const router = Router();

router.route("/register").post(credentialsLimit, uploadLimit, upload.fields([
    { name: "avatar", maxCount: 1 },
    { name: "coverImage", maxCount: 1 }
]), registerUser);
router.route("/login").post(credentialsLimit, loginUser);

// secured routes
router.route("/logout").post(optionalVerifyJWT, logoutUser);
router.route("/refresh-token").post(refreshLimit, refreshAccessToken);
router.route("/change-password").post(verifyJWT, credentialsLimit, changeCurrentPassword);
router.route("/current-user").get(verifyJWT, getCurrentUser);
router.route("/update-account-details").patch(verifyJWT, updateAccountDetails);
router.route("/update-avatar").patch(verifyJWT, uploadLimit, upload.single("avatar"), updateUserAvatar)
  .delete(verifyJWT, uploadLimit, updateUserAvatar);
router.route("/update-cover-image").patch(verifyJWT, uploadLimit, upload.single("coverImage"), updateUsercoverImage)
  .delete(verifyJWT, uploadLimit, updateUsercoverImage);
router.route("/channel-profile/:username").get(optionalVerifyJWT, getUserChannelProfile);
router.route("/watch-history").get(verifyJWT, getWatchHistory);

export default router;
