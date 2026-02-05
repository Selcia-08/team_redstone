function OrderTable({ orders }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Order ID</th>
            <th>Phone</th>
            <th>Address</th>
            <th>Service</th>
            <th>Window</th>
            <th>Latitude</th>
            <th>Longitude</th>
            <th>Created</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <tr key={order.order_id}>
              <td>{order.order_id}</td>
              <td>{order.phone || ""}</td>
              <td>{order.address || ""}</td>
              <td>{order.service_level || "standard"}</td>
              <td>{order.time_window || "any"}</td>
              <td>{Number(order.latitude).toFixed(5)}</td>
              <td>{Number(order.longitude).toFixed(5)}</td>
              <td>{order.created_at ? order.created_at.split("T")[0] : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default OrderTable;
