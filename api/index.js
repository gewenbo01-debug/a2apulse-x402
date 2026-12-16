import { handleHttpRequest } from "../src/router.js";

export default async function handler(req, res) {
  return handleHttpRequest(req, res);
}
