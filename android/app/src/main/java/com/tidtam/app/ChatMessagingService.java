package com.tidtam.app;

import android.os.Bundle;

import androidx.annotation.NonNull;

import com.google.firebase.messaging.RemoteMessage;

import io.capawesome.capacitorjs.plugins.firebase.messaging.MessagingService;

import java.util.Map;

/**
 * รับแจ้งเตือนจาก Firebase: แชทที่ server ส่งมาเป็นข้อมูลล้วน → วาดเอง (ChatNotice) · เรื่องอื่น → ปลั๊กอินเหมือนเดิม
 * แอปอยู่บนจอ → ส่งให้หน้าเว็บเด้งแบนเนอร์ในแอป (nativePush.js) ไม่เด้งซ้อนสองอัน
 */
public class ChatMessagingService extends MessagingService {
    @Override
    public void onMessageReceived(@NonNull RemoteMessage message) {
        Map<String, String> data = message.getData();
        boolean draw = message.getNotification() == null && "chat".equals(data.get("kind")) && data.get("text") != null;
        if (!draw || MainActivity.onScreen) {
            super.onMessageReceived(message);
            return;
        }
        Bundle d = new Bundle();
        for (Map.Entry<String, String> e : data.entrySet()) d.putString(e.getKey(), e.getValue());
        ChatNotice.show(this, d, message.getMessageId());
    }
}
