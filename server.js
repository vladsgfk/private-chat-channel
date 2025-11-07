const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);
const fs = require('fs');
const path = require('path');

// --- НАСТРОЙКИ ---
const MESSAGE_FILE = path.join(__dirname, 'messages.json');
let messageHistory = [];

// Список разрешенных пользователей (Ник: Пароль)
const USERS = {
  // Твой логин и пароль
  "Yahyo": "1095508Yasd", 
  // Логин и пароль для Boyka
  "Boyka": "1095508Basd"
};

// --- 1. ЗАГРУЗКА ИСТОРИИ СООБЩЕНИЙ ---
try {
  if (fs.existsSync(MESSAGE_FILE)) {
    const data = fs.readFileSync(MESSAGE_FILE, 'utf8');
    messageHistory = JSON.parse(data);
    console.log(`Загружено ${messageHistory.length} сообщений из истории.`);
  }
} catch (error) {
  console.error('Ошибка при загрузке истории:', error);
}

// Функция для сохранения истории на диск
function saveMessageHistory() {
  try {
    fs.writeFileSync(MESSAGE_FILE, JSON.stringify(messageHistory, null, 2), 'utf8');
  } catch (error) {
    console.error('Ошибка при сохранении истории:', error);
  }
}

// --- 2. ОБРАБОТКА HTTP ЗАПРОСОВ ---
app.get('/', (req, res) => {
  res.sendFile(__dirname + '/index.html');
});
app.get('/style.css', (req, res) => {
    res.sendFile(__dirname + '/style.css');
}); 

// --- 3. ОБРАБОТКА СОКЕТОВ ---
io.on('connection', (socket) => {
  console.log('Пользователь подключен!');
  
  let isAuthenticated = false; // Флаг, что пользователь не авторизован
  
  // АУТЕНТИФИКАЦИЯ
  socket.on('authenticate', (data) => {
    const { username, password } = data;
    
    if (USERS[username] === password) {
        isAuthenticated = true; 
        socket.username = username; // Сохраняем логин в сокете
        socket.emit('auth_response', { success: true, username: username });
        
        // Отправляем историю ТОЛЬКО после успешной аутентификации
        socket.emit('history', messageHistory);
        
        console.log(`Пользователь ${username} успешно авторизован.`);
    } else {
        socket.emit('auth_response', { success: false });
        console.log(`Попытка неверной авторизации: ${username}`);
    }
  });

  // ОТПРАВКА СООБЩЕНИЙ (только для авторизованных)
  socket.on('chat message', (data) => {
    // ПРОВЕРКА
    if (!isAuthenticated || data.username !== socket.username) {
        console.log('Неавторизованное сообщение заблокировано.');
        return; 
    }
    
    // Формирование объекта сообщения
    const message = {
        username: data.username,
        text: data.text,
        timestamp: new Date().toLocaleTimeString('ru-RU') // Время отправки
    };
    
    messageHistory.push(message);
    saveMessageHistory(); 
    
    // Отправляем всем
    io.emit('chat message', message);
  });

  socket.on('disconnect', () => {
    console.log(`Пользователь ${socket.username || 'неавторизованный'} отключен!`);
  });
});

// --- 4. ЗАПУСК СЕРВЕРА ---
const PORT = 3000;
http.listen(PORT, () => {
  console.log(`Сервер чата запущен на http://localhost:${PORT}`);
});