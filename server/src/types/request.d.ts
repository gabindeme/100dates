import { Types } from "mongoose";

declare global {
  namespace Express {
    export interface Request {
      userId: Types.ObjectId;
      userRole: string;
      /** Users whose dates and categories the request can reach. Set by loadMembers. */
      memberIds: Types.ObjectId[];
    }
  }
}
