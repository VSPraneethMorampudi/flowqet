<?php
// Email Notification Service for Flowqet
// This service sends email notifications for user signups and approvals

function sendEmail($to, $subject, $message, $fromEmail = 'noreply@flowqet.crafttori.com', $fromName = 'Flowqet') {
    $headers = "MIME-Version: 1.0" . "\r\n";
    $headers .= "Content-type:text/html;charset=UTF-8" . "\r\n";
    $headers .= "From: $fromName <$fromEmail>" . "\r\n";
    $headers .= "Reply-To: $fromEmail" . "\r\n";
    
    return mail($to, $subject, $message, $headers);
}

function sendSignupNotification($userEmail, $userName) {
    $subject = "Welcome to Flowqet - Account Pending Approval";
    $message = "
    <html>
    <head>
        <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #3B82F6; color: white; padding: 20px; text-align: center; }
            .content { padding: 20px; background-color: #f9fafb; }
            .footer { padding: 20px; text-align: center; color: #6b7280; font-size: 12px; }
        </style>
    </head>
    <body>
        <div class='container'>
            <div class='header'>
                <h1>Welcome to Flowqet!</h1>
            </div>
            <div class='content'>
                <p>Hello $userName,</p>
                <p>Thank you for signing up for Flowqet. Your account has been created and is currently pending approval by an administrator.</p>
                <p>You will receive another email notification once your account has been approved and you can start using the platform.</p>
                <p>If you have any questions, please contact your administrator.</p>
                <p>Best regards,<br>The Flowqet Team</p>
            </div>
            <div class='footer'>
                <p>This is an automated message. Please do not reply to this email.</p>
            </div>
        </div>
    </body>
    </html>
    ";
    
    return sendEmail($userEmail, $subject, $message);
}

function sendApprovalNotification($userEmail, $userName) {
    $subject = "Your Flowqet Account Has Been Approved";
    $message = "
    <html>
    <head>
        <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #10B981; color: white; padding: 20px; text-align: center; }
            .content { padding: 20px; background-color: #f9fafb; }
            .button { display: inline-block; padding: 12px 24px; background-color: #3B82F6; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
            .footer { padding: 20px; text-align: center; color: #6b7280; font-size: 12px; }
        </style>
    </head>
    <body>
        <div class='container'>
            <div class='header'>
                <h1>Account Approved!</h1>
            </div>
            <div class='content'>
                <p>Hello $userName,</p>
                <p>Great news! Your Flowqet account has been approved by an administrator.</p>
                <p>You can now sign in to your account and start using Flowqet.</p>
                <p style='text-align: center;'>
                    <a href='https://flowqet.crafttori.com/login' class='button'>Sign In Now</a>
                </p>
                <p>If you have any questions, please contact your administrator.</p>
                <p>Best regards,<br>The Flowqet Team</p>
            </div>
            <div class='footer'>
                <p>This is an automated message. Please do not reply to this email.</p>
            </div>
        </div>
    </body>
    </html>
    ";
    
    return sendEmail($userEmail, $subject, $message);
}

function sendAdminNotification($adminEmail, $adminName, $newUserEmail, $newUserName) {
    $subject = "New User Signup - Approval Required";
    $message = "
    <html>
    <head>
        <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #F59E0B; color: white; padding: 20px; text-align: center; }
            .content { padding: 20px; background-color: #f9fafb; }
            .button { display: inline-block; padding: 12px 24px; background-color: #3B82F6; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
            .footer { padding: 20px; text-align: center; color: #6b7280; font-size: 12px; }
        </style>
    </head>
    <body>
        <div class='container'>
            <div class='header'>
                <h1>New User Signup</h1>
            </div>
            <div class='content'>
                <p>Hello $adminName,</p>
                <p>A new user has signed up for Flowqet and requires your approval:</p>
                <ul>
                    <li><strong>Name:</strong> $newUserName</li>
                    <li><strong>Email:</strong> $newUserEmail</li>
                </ul>
                <p style='text-align: center;'>
                    <a href='https://flowqet.crafttori.com/settings' class='button'>Review User</a>
                </p>
                <p>Please log in to approve or reject this user's account.</p>
                <p>Best regards,<br>The Flowqet Team</p>
            </div>
            <div class='footer'>
                <p>This is an automated message. Please do not reply to this email.</p>
            </div>
        </div>
    </body>
    </html>
    ";
    
    return sendEmail($adminEmail, $subject, $message);
}

function sendLeaveLetterEmail($to, $subject, $letter, $employeeName, $employeeId = '', $designation = '') {
    $message = "
    <html>
    <head>
        <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .letter-content { white-space: pre-wrap; }
        </style>
    </head>
    <body>
        <div class='container'>
            <div class='letter-content'>
" . nl2br(htmlspecialchars($letter)) . "
            </div>
        </div>
    </body>
    </html>
    ";
    
    return sendEmail($to, $subject, $message);
}

function sendNotificationEmail($userEmail, $userName, $notificationType, $title, $message, $ticketKey = '', $ticketUrl = '') {
    $subject = "[Flowqet] " . $title;
    
    // Build ticket link if provided
    $ticketLink = '';
    if ($ticketKey && $ticketUrl) {
        $ticketLink = "<p style='text-align: center; margin: 20px 0;'><a href='$ticketUrl' style='display: inline-block; padding: 12px 24px; background-color: #3B82F6; color: white; text-decoration: none; border-radius: 5px;'>View Ticket</a></p>";
    }
    
    $emailMessage = "
    <html>
    <head>
        <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #3B82F6; color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
            .content { padding: 20px; background-color: #f9fafb; border-radius: 0 0 5px 5px; }
            .button { display: inline-block; padding: 12px 24px; background-color: #3B82F6; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
            .footer { padding: 20px; text-align: center; color: #6b7280; font-size: 12px; }
            .notification-type { display: inline-block; padding: 4px 12px; background-color: #EFF6FF; color: #1E40AF; border-radius: 12px; font-size: 12px; font-weight: 600; margin-bottom: 10px; }
        </style>
    </head>
    <body>
        <div class='container'>
            <div class='header'>
                <h1>Flowqet Notification</h1>
            </div>
            <div class='content'>
                <div class='notification-type'>" . htmlspecialchars($notificationType) . "</div>
                <p>Hello $userName,</p>
                <p>$message</p>
                $ticketLink
                <p>You can manage your email notification preferences in your <a href='https://flowqet.crafttori.com/settings'>Settings</a>.</p>
                <p>Best regards,<br>The Flowqet Team</p>
            </div>
            <div class='footer'>
                <p>This is an automated message. Please do not reply to this email.</p>
            </div>
        </div>
    </body>
    </html>
    ";
    
    return sendEmail($userEmail, $subject, $emailMessage);
}

function sendOtpEmail($userEmail, $userName, $otp) {
    $subject = "Password Change Verification Code - Flowqet";
    $message = "
    <html>
    <head>
        <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #3B82F6; color: white; padding: 20px; text-align: center; }
            .content { padding: 20px; background-color: #f9fafb; }
            .otp-box { background-color: #EFF6FF; border: 2px dashed #3B82F6; padding: 20px; text-align: center; margin: 20px 0; border-radius: 8px; }
            .otp-code { font-size: 32px; font-weight: bold; color: #1E40AF; letter-spacing: 8px; font-family: 'Courier New', monospace; }
            .warning { background-color: #FEF3C7; border-left: 4px solid #F59E0B; padding: 12px; margin: 20px 0; }
            .footer { padding: 20px; text-align: center; color: #6b7280; font-size: 12px; }
        </style>
    </head>
    <body>
        <div class='container'>
            <div class='header'>
                <h1>Password Change Verification</h1>
            </div>
            <div class='content'>
                <p>Hello $userName,</p>
                <p>You have requested to change your password. Please use the verification code below:</p>
                <div class='otp-box'>
                    <div class='otp-code'>$otp</div>
                </div>
                <div class='warning'>
                    <strong>⚠️ Security Notice:</strong> This code will expire in 10 minutes. If you did not request this password change, please ignore this email and contact your administrator immediately.
                </div>
                <p>Enter this code in the password change form to complete the process.</p>
                <p>Best regards,<br>The Flowqet Team</p>
            </div>
            <div class='footer'>
                <p>This is an automated message. Please do not reply to this email.</p>
                <p>For security reasons, never share this code with anyone.</p>
            </div>
        </div>
    </body>
    </html>
    ";
    
    return sendEmail($userEmail, $subject, $message);
}

