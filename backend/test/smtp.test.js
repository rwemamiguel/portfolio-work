import { test, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import request from 'supertest';
import {
  startDb,
  stopDb,
  resetDb,
  clearIntegrationEnv,
  mockFetch,
} from './helpers.js';
import app from '../src/app.js';
import Message from '../src/models/Message.js';
import EmailDelivery from '../src/models/EmailDelivery.js';
import { attemptDelivery } from '../src/lib/mailer.js';

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

let smtp;
let fetchMock = null;

function createFakeSmtp() {
  const received = [];
  const sockets = new Set();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.setEncoding('utf8');
    socket.write('220 localhost ESMTP portfolio-test\r\n');

    let buffer = '';
    let inData = false;
    let dataLines = [];
    let from = '';
    let to = '';
    let authStep = '';

    function finishData() {
      received.push({ from, to, data: dataLines.join('\r\n') });
      from = '';
      to = '';
      dataLines = [];
      inData = false;
      socket.write('250 2.0.0 OK queued\r\n');
    }

    function handleLine(line) {
      if (inData) {
        if (line === '.') finishData();
        else dataLines.push(line.startsWith('..') ? line.slice(1) : line);
        return;
      }
      if (authStep === 'user') {
        authStep = 'pass';
        socket.write('334 UGFzc3dvcmQ6\r\n');
        return;
      }
      if (authStep === 'pass') {
        authStep = '';
        socket.write('235 2.7.0 Authentication successful\r\n');
        return;
      }
      const space = line.indexOf(' ');
      const command = (space === -1 ? line : line.slice(0, space)).toUpperCase();
      const arg = space === -1 ? '' : line.slice(space + 1);
      if (command === 'EHLO' || command === 'HELO') {
        socket.write('250-localhost\r\n250-AUTH PLAIN LOGIN\r\n250 SIZE 10485760\r\n');
      } else if (command === 'AUTH') {
        const upper = arg.toUpperCase();
        if (upper.startsWith('LOGIN')) {
          if (arg.trim().split(/\s+/).length > 1) {
            authStep = 'pass';
            socket.write('334 UGFzc3dvcmQ6\r\n');
          } else {
            authStep = 'user';
            socket.write('334 VXNlcm5hbWU6\r\n');
          }
        } else if (upper.startsWith('PLAIN')) {
          if (arg.trim() === 'PLAIN') socket.write('334 \r\n');
          else socket.write('235 2.7.0 Authentication successful\r\n');
        } else {
          socket.write('504 Unrecognized authentication type\r\n');
        }
      } else if (command === 'MAIL') {
        from = arg;
        socket.write('250 2.1.0 OK\r\n');
      } else if (command === 'RCPT') {
        to = arg;
        socket.write('250 2.1.5 OK\r\n');
      } else if (command === 'DATA') {
        inData = true;
        dataLines = [];
        socket.write('354 End data with <CR><LF>.<CR><LF>\r\n');
      } else if (command === 'QUIT') {
        socket.end('221 2.0.0 Bye\r\n');
      } else if (command === 'RSET' || command === 'NOOP') {
        socket.write('250 2.0.0 OK\r\n');
      } else if (command === '') {
        socket.write('250 2.0.0 OK\r\n');
      } else {
        socket.write('502 Command not implemented\r\n');
      }
    }

    socket.on('data', (chunk) => {
      buffer += chunk;
      let index;
      while ((index = buffer.indexOf('\r\n')) !== -1) {
        const line = buffer.slice(0, index);
        buffer = buffer.slice(index + 2);
        handleLine(line);
      }
    });
    socket.on('error', () => {});
    socket.on('close', () => sockets.delete(socket));
  });

  const handle = {
    received,
    port: 0,
    async start() {
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      handle.port = server.address().port;
      return handle.port;
    },
    async stop() {
      for (const socket of sockets) socket.destroy();
      await new Promise((resolve) => server.close(resolve));
    },
  };
  return handle;
}

function setSmtpEnv(port) {
  process.env.EMAIL_PROVIDER = 'smtp';
  process.env.SMTP_HOST = '127.0.0.1';
  process.env.SMTP_PORT = String(port);
  process.env.SMTP_SECURE = 'false';
  process.env.SMTP_REQUIRE_TLS = 'false';
  process.env.SMTP_USER = 'smtp-user@example.test';
  process.env.SMTP_PASS = 'smtp-app-password';
  process.env.EMAIL_FROM = 'Portfolio <hello@example.test>';
  process.env.ADMIN_NOTIFICATION_EMAIL = 'owner@example.test';
  process.env.EMAIL_REPLY_TO = 'reply@example.test';
}

function contactBody(overrides = {}) {
  return {
    name: 'Ada Visitor',
    email: 'ada@example.test',
    subject: 'Project enquiry',
    message: 'Hello, I would like to talk about an SMTP backend project.',
    ...overrides,
  };
}

function submitContact(body) {
  return request(app)
    .post('/api/messages')
    .set('User-Agent', BROWSER_UA)
    .set('X-Forwarded-For', '10.9.9.' + Math.floor(Math.random() * 200 + 1))
    .send(body);
}

before(async () => {
  clearIntegrationEnv();
  smtp = createFakeSmtp();
  await smtp.start();
  await startDb();
});

after(async () => {
  await stopDb();
  await smtp.stop();
});

beforeEach(async () => {
  clearIntegrationEnv();
  smtp.received.length = 0;
  await resetDb();
});

afterEach(() => {
  if (fetchMock) {
    fetchMock.restore();
    fetchMock = null;
  }
  clearIntegrationEnv();
});

test('SMTP/Nodemailer sends the admin notification and records provider smtp', async () => {
  setSmtpEnv(smtp.port);
  fetchMock = mockFetch(async () => {
    throw new Error('Resend fetch must not be called when EMAIL_PROVIDER=smtp');
  });

  const res = await submitContact(contactBody());
  assert.equal(res.status, 201);
  assert.equal(res.body.ok, true);

  const message = await Message.findById(res.body.id);
  assert.ok(message);
  assert.equal(message.emailStatus, 'sent');
  assert.equal(message.emailProvider, 'smtp');
  assert.match(message.providerMessageId, /^<[a-f0-9]+@example\.test>$/);
  assert.equal(message.emailAttempts, 1);
  assert.equal(message.emailLastError, '');
  assert.ok(message.emailSentAt instanceof Date);

  const delivery = await EmailDelivery.findOne({ message: message._id });
  assert.equal(delivery.provider, 'smtp');
  assert.equal(delivery.status, 'sent');
  assert.equal(delivery.attempts, 1);
  assert.equal(delivery.providerMessageId, message.providerMessageId);

  assert.equal(fetchMock.calls.length, 0);
  assert.equal(smtp.received.length, 1);
  const delivered = smtp.received[0];
  assert.match(delivered.from, /hello@example\.test/);
  assert.match(delivered.to, /owner@example\.test/);
  assert.match(delivered.data, /From: Ada Visitor/);
  assert.match(delivered.data, /Reply-To: ada@example\.test/i);
  assert.match(delivered.data, /New portfolio message from Ada Visitor/);
  assert.match(delivered.data, /an SMTP backend project/);
});

test('a failed Resend job can be retried with SMTP after switching EMAIL_PROVIDER', async () => {
  // No email env configured: the saved message and delivery job are marked failed.
  const res = await submitContact(contactBody({ subject: 'Switch provider', message: 'Retry me over SMTP.' }));
  assert.equal(res.status, 201);
  let message = await Message.findById(res.body.id);
  assert.equal(message.emailStatus, 'failed');
  assert.equal(message.emailProvider, 'resend');
  assert.match(message.emailLastError, /RESEND_API_KEY is not configured/);

  let delivery = await EmailDelivery.findOne({ message: message._id });
  assert.equal(delivery.provider, 'resend');
  assert.equal(delivery.status, 'failed');

  // Configure SMTP and manually retry the existing failed job.
  setSmtpEnv(smtp.port);
  const attempted = await attemptDelivery(delivery._id, { manual: true });
  assert.equal(attempted.status, 'sent');
  assert.equal(attempted.provider, 'smtp');

  message = await Message.findById(res.body.id);
  assert.equal(message.emailStatus, 'sent');
  assert.equal(message.emailProvider, 'smtp');
  assert.equal(message.emailLastError, '');
  assert.match(message.providerMessageId, /^<[a-f0-9]+@example\.test>$/);

  delivery = await EmailDelivery.findById(delivery._id);
  assert.equal(delivery.status, 'sent');
  assert.equal(delivery.provider, 'smtp');
  assert.equal(smtp.received.length, 1);
  assert.match(smtp.received[0].data, /Retry me over SMTP/);
});
