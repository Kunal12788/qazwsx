import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// In-memory store for active deliveries
// Map<packageId, { status: string, scannedItems: string[], totalItems: number }>
const activeDeliveries = new Map();

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer);
  const PORT = 3000;

  // Socket.io logic
  io.on("connection", (socket) => {
    console.log("Client connected:", socket.id);

    socket.on("join_delivery", (packageId) => {
      socket.join(packageId);
      // Send current state to the joining client
      const deliveryState = activeDeliveries.get(packageId);
      if (deliveryState) {
        socket.emit("delivery_state", deliveryState);
      }
    });

    socket.on("start_delivery", (data) => {
      // data: { packageId, totalItems }
      if (!activeDeliveries.has(data.packageId)) {
        activeDeliveries.set(data.packageId, {
          status: "in-transit",
          scannedItems: [],
          totalItems: data.totalItems || 0,
          startTime: new Date().toISOString()
        });
      }
      io.to(data.packageId).emit("delivery_started", activeDeliveries.get(data.packageId));
    });

    socket.on("scan_item", (data) => {
      // data: { packageId, itemId }
      const delivery = activeDeliveries.get(data.packageId);
      if (delivery) {
        if (!delivery.scannedItems.includes(data.itemId)) {
          delivery.scannedItems.push(data.itemId);
          io.to(data.packageId).emit("item_scanned", { 
            itemId: data.itemId, 
            scannedItems: delivery.scannedItems 
          });
          
          // Check if all items scanned
          if (delivery.scannedItems.length >= delivery.totalItems) {
             io.to(data.packageId).emit("all_items_scanned");
          }
        }
      }
    });

    socket.on("complete_delivery", (packageId) => {
      const delivery = activeDeliveries.get(packageId);
      if (delivery) {
        delivery.status = "delivered";
        delivery.endTime = new Date().toISOString();
        io.to(packageId).emit("delivery_completed", delivery);
        // Optionally clear from memory after some time or keep for history
        // activeDeliveries.delete(packageId); 
      }
    });

    socket.on("disconnect", () => {
      console.log("Client disconnected:", socket.id);
    });
  });

  // API routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
