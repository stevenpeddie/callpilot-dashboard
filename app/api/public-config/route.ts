import { BASE_URL } from '@/lib/baseUrl';

// Read by the Sales Lane page: its Tender Lane button, and the server that holds each business's own details.
export function GET() {
  return Response.json({ tender_lane_url: '/dashboard/ai-jigsaw/tender-lane', api_base: BASE_URL.replace(/\/$/, '') });
}
