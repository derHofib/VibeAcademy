-- E-58: Unterschrift über den persönlichen Link ohne zusätzliche Bestätigung
--   'link'            – Schulungseinstellung „Code/Passwort verlangen“ ist aus
--   'link_no_contact' – Bestätigung verlangt, aber für die Person ist weder E-Mail noch Konto hinterlegt
ALTER TABLE signature DROP CONSTRAINT IF EXISTS signature_auth_method_check;
ALTER TABLE signature ADD CONSTRAINT signature_auth_method_check
  CHECK (auth_method IN ('password','otp_mail','otp_sms','sso','provider','link','link_no_contact'));
