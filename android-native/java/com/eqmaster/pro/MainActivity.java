package com.eqmaster.pro;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SystemEqPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
