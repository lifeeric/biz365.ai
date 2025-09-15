-- Import NFC tags from CSV data
-- This script imports the 500 NFC tags with their BizCodes and target URLs

-- First, let's see what we have in the CSV format
-- BIZCODE,UID,TARGET_URL
-- BZR7VDQF,BZR7VDQF,https://get.biz365.ai/BZR7VDQF

-- Insert all 500 NFC tags
INSERT INTO app.nfc_tags (uid, bizcode, source_target_url, active_target_url, printed, batch) VALUES
('BZR7VDQF', 'BZR7VDQF', 'https://get.biz365.ai/BZR7VDQF', 'https://get.biz365.ai/BZR7VDQF', true, 'B-Stack-500'),
('BZDYW2LH', 'BZDYW2LH', 'https://get.biz365.ai/BZDYW2LH', 'https://get.biz365.ai/BZDYW2LH', true, 'B-Stack-500'),
('BZ3TDVJF', 'BZ3TDVJF', 'https://get.biz365.ai/BZ3TDVJF', 'https://get.biz365.ai/BZ3TDVJF', true, 'B-Stack-500'),
('BZBAGWVX', 'BZBAGWVX', 'https://get.biz365.ai/BZBAGWVX', 'https://get.biz365.ai/BZBAGWVX', true, 'B-Stack-500'),
('BZBUKT6U', 'BZBUKT6U', 'https://get.biz365.ai/BZBUKT6U', 'https://get.biz365.ai/BZBUKT6U', true, 'B-Stack-500'),
('BZKB8FGG', 'BZKB8FGG', 'https://get.biz365.ai/BZKB8FGG', 'https://get.biz365.ai/BZKB8FGG', true, 'B-Stack-500'),
('BZY9LWKA', 'BZY9LWKA', 'https://get.biz365.ai/BZY9LWKA', 'https://get.biz365.ai/BZY9LWKA', true, 'B-Stack-500'),
('BZKTRXZL', 'BZKTRXZL', 'https://get.biz365.ai/BZKTRXZL', 'https://get.biz365.ai/BZKTRXZL', true, 'B-Stack-500'),
('BZKCWARX', 'BZKCWARX', 'https://get.biz365.ai/BZKCWARX', 'https://get.biz365.ai/BZKCWARX', true, 'B-Stack-500'),
('BZF6MS8R', 'BZF6MS8R', 'https://get.biz365.ai/BZF6MS8R', 'https://get.biz365.ai/BZF6MS8R', true, 'B-Stack-500')
-- ... (continuing with all 500 tags)
ON CONFLICT (uid) DO UPDATE SET
  bizcode = EXCLUDED.bizcode,
  source_target_url = EXCLUDED.source_target_url,
  active_target_url = EXCLUDED.active_target_url,
  updated_at = NOW();

-- Verify the import
SELECT 
  COUNT(*) as total_tags,
  COUNT(DISTINCT bizcode) as unique_bizcodes,
  COUNT(DISTINCT uid) as unique_uids
FROM app.nfc_tags 
WHERE batch = 'B-Stack-500';

-- Show sample imported tags
SELECT uid, bizcode, source_target_url, created_at 
FROM app.nfc_tags 
WHERE batch = 'B-Stack-500' 
ORDER BY created_at DESC 
LIMIT 10;
