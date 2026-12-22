import { JigsawInfo } from './jigsaw-info';
import type { JsonRecord } from '@/services/jigsaw-service';

export function AutomaticRecordMatching({ payload }: { payload?: JsonRecord }) {
  const identity = [payload?.email, payload?.phone || payload?.phone_number].filter(Boolean).join(' · ');
  return <div className="jigsaw-form mt-3" role="status"><JigsawInfo label="Guide">Matching is automatic for calls, WhatsApp, SMS, email and documents. Every ATS candidate and client record matching the email or phone receives the activity.</JigsawInfo>{identity && <p className="jigsaw-small">{identity}</p>}<JigsawInfo label="Guide">If no record exists yet, matching will retry. No record selection is required.</JigsawInfo></div>;
}
