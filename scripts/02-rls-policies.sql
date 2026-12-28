-- RLS Policies for organizations
CREATE POLICY "organizations_read" ON organizations FOR SELECT
  USING (true);

CREATE POLICY "organizations_insert" ON organizations FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "organizations_update" ON organizations FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM users 
    WHERE users.org_id = organizations.id 
    AND users.id = auth.uid() 
    AND users.role = 'admin'
  ));

-- RLS Policies for users
CREATE POLICY "users_read" ON users FOR SELECT
  USING (org_id = (SELECT org_id FROM users WHERE id = auth.uid()));

CREATE POLICY "users_insert" ON users FOR INSERT
  WITH CHECK (org_id = (SELECT org_id FROM users WHERE id = auth.uid()) 
    AND (SELECT role FROM users WHERE id = auth.uid()) = 'admin');

CREATE POLICY "users_update" ON users FOR UPDATE
  USING (org_id = (SELECT org_id FROM users WHERE id = auth.uid())
    AND ((SELECT role FROM users WHERE id = auth.uid()) = 'admin' OR id = auth.uid()));

CREATE POLICY "users_delete" ON users FOR DELETE
  USING (org_id = (SELECT org_id FROM users WHERE id = auth.uid())
    AND (SELECT role FROM users WHERE id = auth.uid()) = 'admin');

-- RLS Policies for assets
CREATE POLICY "assets_read" ON assets FOR SELECT
  USING (org_id = (SELECT org_id FROM users WHERE id = auth.uid()));

CREATE POLICY "assets_insert" ON assets FOR INSERT
  WITH CHECK (org_id = (SELECT org_id FROM users WHERE id = auth.uid())
    AND (SELECT role FROM users WHERE id = auth.uid()) IN ('admin', 'supervisor'));

CREATE POLICY "assets_update" ON assets FOR UPDATE
  USING (org_id = (SELECT org_id FROM users WHERE id = auth.uid())
    AND (SELECT role FROM users WHERE id = auth.uid()) IN ('admin', 'supervisor'));

CREATE POLICY "assets_delete" ON assets FOR DELETE
  USING (org_id = (SELECT org_id FROM users WHERE id = auth.uid())
    AND (SELECT role FROM users WHERE id = auth.uid()) = 'admin');

-- RLS Policies for inventory
CREATE POLICY "inventory_read" ON inventory FOR SELECT
  USING (org_id = (SELECT org_id FROM users WHERE id = auth.uid()));

CREATE POLICY "inventory_insert" ON inventory FOR INSERT
  WITH CHECK (org_id = (SELECT org_id FROM users WHERE id = auth.uid())
    AND (SELECT role FROM users WHERE id = auth.uid()) IN ('admin', 'supervisor'));

CREATE POLICY "inventory_update" ON inventory FOR UPDATE
  USING (org_id = (SELECT org_id FROM users WHERE id = auth.uid())
    AND (SELECT role FROM users WHERE id = auth.uid()) IN ('admin', 'supervisor'));

CREATE POLICY "inventory_delete" ON inventory FOR DELETE
  USING (org_id = (SELECT org_id FROM users WHERE id = auth.uid())
    AND (SELECT role FROM users WHERE id = auth.uid()) = 'admin');

-- RLS Policies for work_orders
CREATE POLICY "work_orders_read" ON work_orders FOR SELECT
  USING (org_id = (SELECT org_id FROM users WHERE id = auth.uid()));

CREATE POLICY "work_orders_insert" ON work_orders FOR INSERT
  WITH CHECK (org_id = (SELECT org_id FROM users WHERE id = auth.uid())
    AND (SELECT role FROM users WHERE id = auth.uid()) IN ('admin', 'supervisor'));

CREATE POLICY "work_orders_update" ON work_orders FOR UPDATE
  USING (org_id = (SELECT org_id FROM users WHERE id = auth.uid())
    AND (
      (SELECT role FROM users WHERE id = auth.uid()) IN ('admin', 'supervisor')
      OR assigned_to = auth.uid()
    ));

CREATE POLICY "work_orders_delete" ON work_orders FOR DELETE
  USING (org_id = (SELECT org_id FROM users WHERE id = auth.uid())
    AND (SELECT role FROM users WHERE id = auth.uid()) = 'admin');

-- RLS Policies for work_order_items
CREATE POLICY "work_order_items_read" ON work_order_items FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM work_orders 
    WHERE work_orders.id = work_order_items.work_order_id
    AND work_orders.org_id = (SELECT org_id FROM users WHERE id = auth.uid())
  ));

CREATE POLICY "work_order_items_insert" ON work_order_items FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM work_orders 
    WHERE work_orders.id = work_order_items.work_order_id
    AND work_orders.org_id = (SELECT org_id FROM users WHERE id = auth.uid())
  ));

CREATE POLICY "work_order_items_update" ON work_order_items FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM work_orders 
    WHERE work_orders.id = work_order_items.work_order_id
    AND work_orders.org_id = (SELECT org_id FROM users WHERE id = auth.uid())
  ));

CREATE POLICY "work_order_items_delete" ON work_order_items FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM work_orders 
    WHERE work_orders.id = work_order_items.work_order_id
    AND work_orders.org_id = (SELECT org_id FROM users WHERE id = auth.uid())
  ));

-- RLS Policies for maintenance_history
CREATE POLICY "maintenance_history_read" ON maintenance_history FOR SELECT
  USING (org_id = (SELECT org_id FROM users WHERE id = auth.uid()));

CREATE POLICY "maintenance_history_insert" ON maintenance_history FOR INSERT
  WITH CHECK (org_id = (SELECT org_id FROM users WHERE id = auth.uid())
    AND (SELECT role FROM users WHERE id = auth.uid()) IN ('admin', 'supervisor'));

-- RLS Policies for asset_logs
CREATE POLICY "asset_logs_read" ON asset_logs FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM assets 
    WHERE assets.id = asset_logs.asset_id
    AND assets.org_id = (SELECT org_id FROM users WHERE id = auth.uid())
  ));

CREATE POLICY "asset_logs_insert" ON asset_logs FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM assets 
    WHERE assets.id = asset_logs.asset_id
    AND assets.org_id = (SELECT org_id FROM users WHERE id = auth.uid())
  ));
