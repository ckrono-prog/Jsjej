import { Router, type IRouter } from "express";
import healthRouter from "./health";
import videosRouter from "./videos";
import downloadRouter from "./download";

const router: IRouter = Router();

router.use(healthRouter);
router.use(videosRouter);
router.use(downloadRouter);

export default router;
