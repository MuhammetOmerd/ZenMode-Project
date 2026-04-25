"""
Email background tasks (simulated)
"""
import logging
from app.workers.celery_app import celery_app

_logger = logging.getLogger("zenteam.workers")

@celery_app.task(name="send_account_status_email")
def send_account_status_email(email: str, is_active: bool, is_superuser: bool = None):
    """
    Simulate sending an email notification when an account status changes.
    In a real-world scenario, this would connect to an SMTP server or email API.
    """
    _logger.info("=" * 50)
    _logger.info(f"EMAIL SIMULATION: Sending account status update to {email}")
    
    if is_active is False:
        _logger.info("Subject: Hesabınız Askıya Alındı")
        _logger.info("Body: Merhaba, sistem yöneticisi tarafından hesabınız geçici olarak askıya alınmıştır.")
    elif is_active is True:
        _logger.info("Subject: Hesabınız Aktif Edildi")
        _logger.info("Body: Merhaba, sistem yöneticisi tarafından hesabınız tekrar aktif edilmiştir. Sisteme giriş yapabilirsiniz.")
        
    if is_superuser is True:
        _logger.info("Subject: Yönetici Yetkisi Verildi")
        _logger.info("Body: Merhaba, hesabınıza süper yönetici (admin) yetkileri tanımlanmıştır.")
    elif is_superuser is False:
        _logger.info("Subject: Yönetici Yetkisi Alındı")
        _logger.info("Body: Merhaba, hesabınızdaki süper yönetici (admin) yetkileri kaldırılmıştır.")
        
    _logger.info("=" * 50)
    
    return {"status": "simulated", "email": email}
